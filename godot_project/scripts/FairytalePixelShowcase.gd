extends Control
## 《雲霧島之歌》270p 經典明亮奇幻 3D 轉像素 ARPG (Godot 4.8)
## 鎖定方案 A（Q 版 3 頭身 KayKit 骨架）：
## - 支援男女體型切換、初心者 -> 劍士／法師／刺客／牧師 5 階段轉職
## - 支援 6 款彩蛋髮型（+0.1% 趣味詞條）、8 色染髮、初心者枕頭／木棍／平底鍋／木劍
## - 支援 WASD 等角移動、滑鼠瞄準、翻滾取消後搖 (Roll Cancel)、普攻輸入緩衝 (Input Buffer)

enum JobClass { NOVICE, SWORDSMAN, MAGE, ASSASSIN, CLERIC }

const ISO_UP := Vector3(-0.70710678, 0.0, -0.70710678)
const ISO_RIGHT := Vector3(0.70710678, 0.0, -0.70710678)
const CAM_OFFSET := Vector3(14.0, 15.5, 14.0)
const JOB_NAMES := ["初心者", "劍士", "法師", "刺客", "牧師"]
const HAIR_NAMES := ["遮單眼中二瀏海 (+0.1%命中)", "元氣翹呆毛 (+0.1%閃避)", "活力雙馬尾 (+0.1%移速)", "蓬鬆爆炸頭 (+1物防)", "俐落高馬尾 (+0.1%攻速)", "中分長直髮 (+0.1%回魔)"]
const HAIR_COLORS := [Color("#f4c430"), Color("#8c5230"), Color("#f472b6"), Color("#38bdf8"), Color("#4ade80"), Color("#e2e8f0"), Color("#ef4444"), Color("#a78bfa")]

var current_job: JobClass = JobClass.NOVICE
var is_female := true
var hair_idx := 2
var hair_color_idx := 1
var pixel_shrink := 3 # 3 = 270p default, 2 = 360p, 1 = HD

var player_pos := Vector3(0.4, 0.0, 1.4)
var aim_world := Vector3(2.0, 0.0, 1.4)
var facing_angle := 0.0
var pointer_aim_active := false

var dodge_timer := 0.0
var dodge_duration := 0.40
var dodge_dir := Vector3(0.0, 0.0, 1.0)
var attack_cd := 0.0
var attack_buffer := 0.0
var busy_timer := 0.0
var combo_step := 0

var viewport_container: SubViewportContainer
var sub_viewport: SubViewport
var world_root: Node3D
var camera: Camera3D
var reticle: MeshInstance3D
var status_label: Label

var hero_root: Node3D
var visual_pivot: Node3D
var job_nodes: Dictionary = {}
var job_aps: Dictionary = {}
var hair_mat := StandardMaterial3D.new()
var projectiles: Array[Dictionary] = []


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	hair_mat.albedo_color = HAIR_COLORS[hair_color_idx]
	hair_mat.roughness = 0.78
	_build_viewport_and_world()
	_build_hud()
	_load_town_and_hero()
	_apply_job(JobClass.NOVICE)


func _build_viewport_and_world() -> void:
	viewport_container = SubViewportContainer.new()
	viewport_container.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	viewport_container.stretch = true
	viewport_container.stretch_shrink = pixel_shrink
	viewport_container.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var smat := ShaderMaterial.new()
	smat.shader = preload("res://shaders/fairytale_pixel_outline.gdshader")
	viewport_container.material = smat
	add_child(viewport_container)

	sub_viewport = SubViewport.new()
	sub_viewport.handle_input_locally = false
	sub_viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	sub_viewport.msaa_3d = Viewport.MSAA_DISABLED
	viewport_container.add_child(sub_viewport)

	world_root = Node3D.new()
	sub_viewport.add_child(world_root)

	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#a7e4f8")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#fff9e6")
	env.ambient_light_energy = 0.76
	var we := WorldEnvironment.new()
	we.environment = env
	world_root.add_child(we)

	var sun := DirectionalLight3D.new()
	sun.light_color = Color("#fff4d4")
	sun.light_energy = 1.5
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-52.0, 38.0, 0.0)
	world_root.add_child(sun)

	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 12.6
	camera.near = 0.5
	camera.far = 90.0
	camera.position = CAM_OFFSET
	world_root.add_child(camera)
	camera.look_at(Vector3(0.0, 0.72, 0.0), Vector3.UP)

	var ground := MeshInstance3D.new()
	var gmesh := PlaneMesh.new()
	gmesh.size = Vector2(52.0, 52.0)
	var gmat := StandardMaterial3D.new()
	gmat.albedo_color = Color("#73bb59")
	gmat.roughness = 0.96
	ground.mesh = gmesh
	ground.material_override = gmat
	world_root.add_child(ground)

	var plaza := MeshInstance3D.new()
	var pmesh := CylinderMesh.new()
	pmesh.top_radius = 8.0
	pmesh.bottom_radius = 8.2
	pmesh.height = 0.06
	var pmat := StandardMaterial3D.new()
	pmat.albedo_color = Color("#dfd1b6")
	pmat.roughness = 0.95
	plaza.mesh = pmesh
	plaza.material_override = pmat
	plaza.position.y = 0.01
	world_root.add_child(plaza)

	reticle = MeshInstance3D.new()
	var rmesh := TorusMesh.new()
	rmesh.inner_radius = 0.28
	rmesh.outer_radius = 0.40
	var rmat := StandardMaterial3D.new()
	rmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rmat.albedo_color = Color("#fef08a")
	reticle.mesh = rmesh
	reticle.material_override = rmat
	reticle.position.y = 0.06
	world_root.add_child(reticle)


func _build_hud() -> void:
	var hud := CanvasLayer.new()
	add_child(hud)

	var top_bar := HBoxContainer.new()
	top_bar.position = Vector2(14, 14)
	top_bar.add_theme_constant_override("separation", 6)
	hud.add_child(top_bar)

	for i in JOB_NAMES.size():
		var b := Button.new()
		b.text = JOB_NAMES[i]
		b.pressed.connect(func(): _apply_job(i as JobClass))
		top_bar.add_child(b)

	var btn_gender := Button.new()
	btn_gender.text = "切換男/女"
	btn_gender.pressed.connect(func():
		is_female = not is_female
		_refresh_status()
	)
	top_bar.add_child(btn_gender)

	var btn_hair := Button.new()
	btn_hair.text = "換彩蛋髮型"
	btn_hair.pressed.connect(func():
		hair_idx = (hair_idx + 1) % HAIR_NAMES.size()
		_refresh_status()
	)
	top_bar.add_child(btn_hair)

	var btn_color := Button.new()
	btn_color.text = "換髮色"
	btn_color.pressed.connect(func():
		hair_color_idx = (hair_color_idx + 1) % HAIR_COLORS.size()
		hair_mat.albedo_color = HAIR_COLORS[hair_color_idx]
		_refresh_status()
	)
	top_bar.add_child(btn_color)

	var btn_px := Button.new()
	btn_px.text = "270p/360p/HD"
	btn_px.pressed.connect(_cycle_pixel_mode)
	top_bar.add_child(btn_px)

	status_label = Label.new()
	status_label.position = Vector2(16, 54)
	status_label.add_theme_color_override("font_color", Color("#fef9c3"))
	status_label.add_theme_color_override("font_outline_color", Color("#1e1b2e"))
	status_label.add_theme_constant_override("outline_size", 4)
	hud.add_child(status_label)
	_refresh_status()


func _refresh_status() -> void:
	if status_label:
		var g := "女" if is_female else "男"
		status_label.text = "%s（%s）· %s  |  WASD 移動 · 左鍵連斬 · Space 翻滾取消後搖 · Q 職業技能" % [JOB_NAMES[current_job], g, HAIR_NAMES[hair_idx]]


func _load_glb(path: String) -> Node3D:
	if not ResourceLoader.exists(path):
		return null
	var packed := load(path) as PackedScene
	return packed.instantiate() as Node3D if packed else null


func _normalize_height(node: Node3D, target_h: float) -> void:
	var aabb := _compute_aabb(node)
	if aabb.size.y > 0.001:
		var s := target_h / aabb.size.y
		node.scale *= s
		var aabb2 := _compute_aabb(node)
		node.position.y -= aabb2.position.y


func _compute_aabb(root: Node3D) -> AABB:
	var result := AABB()
	var first := true
	for child in root.find_children("*", "MeshInstance3D", true, false):
		var mi := child as MeshInstance3D
		if mi and mi.mesh:
			var world_box := (root.global_transform.affine_inverse() * mi.global_transform) * mi.mesh.get_aabb()
			result = world_box if first else result.merge(world_box)
			first = false
	return result


func _load_town_and_hero() -> void:
	var props := [
		["res://assets/models/town/Inn.glb", 6.2, Vector3(-9.2, 0.0, -9.2), 0.56],
		["res://assets/models/town/Blacksmith.glb", 5.4, Vector3(2.8, 0.0, -11.4), -0.25],
		["res://assets/models/town/Mill.glb", 8.2, Vector3(11.4, 0.0, -10.8), -0.78],
		["res://assets/models/town/Bonfire_Lit.glb", 1.35, Vector3(0.0, 0.0, -3.4), 0.0],
		["res://assets/models/town/MarketStand_1.glb", 2.9, Vector3(-6.0, 0.0, -3.5), 0.78],
		["res://assets/models/town/Tree1.glb", 6.2, Vector3(7.5, 0.0, -13.5), 1.4],
		["res://assets/models/town/Tree2.glb", 5.8, Vector3(-13.2, 0.0, -2.5), 0.8],
	]
	for item in props:
		var inst := _load_glb(item[0])
		if inst:
			world_root.add_child(inst)
			_normalize_height(inst, item[1])
			inst.position.x = item[2].x
			inst.position.z = item[2].z
			inst.rotation.y = item[3]

	hero_root = Node3D.new()
	world_root.add_child(hero_root)
	visual_pivot = Node3D.new()
	hero_root.add_child(visual_pivot)

	var job_sources := {
		JobClass.NOVICE: "res://assets/models/heroes/kaykit_rogue.glb",
		JobClass.SWORDSMAN: "res://assets/models/heroes/kaykit_knight.glb",
		JobClass.MAGE: "res://assets/models/heroes/kaykit_mage.glb",
		JobClass.ASSASSIN: "res://assets/models/heroes/kaykit_rogue_hooded.glb",
		JobClass.CLERIC: "res://assets/models/heroes/kaykit_mage.glb",
	}
	for job_id in job_sources.keys():
		var inst := _load_glb(job_sources[job_id])
		if inst:
			visual_pivot.add_child(inst)
			_normalize_height(inst, 1.72)
			inst.visible = false
			job_nodes[job_id] = inst
			job_aps[job_id] = inst.find_child("AnimationPlayer", true, false) as AnimationPlayer


func _apply_job(job: JobClass) -> void:
	current_job = job
	for j in job_nodes.keys():
		job_nodes[j].visible = (j == job)
	_refresh_status()
	_play_idle()


func _cycle_pixel_mode() -> void:
	pixel_shrink = 2 if pixel_shrink == 3 else (1 if pixel_shrink == 2 else 3)
	viewport_container.stretch_shrink = pixel_shrink
	var smat := viewport_container.material as ShaderMaterial
	if smat:
		smat.set_shader_parameter("enable_pixel_fx", pixel_shrink > 1)


func _active_ap() -> AnimationPlayer:
	return job_aps.get(current_job, null)


func _play_on(anim_name: String, speed := 1.0, fade := 0.08) -> void:
	var ap := _active_ap()
	if ap and ap.has_animation(anim_name) and ap.current_animation != anim_name:
		ap.play(anim_name, fade, speed)


func _play_idle() -> void:
	_play_on("Idle", 1.0, 0.12)


func _play_run() -> void:
	_play_on("Running_A", 1.32 if current_job == JobClass.ASSASSIN else 1.18, 0.08)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		pointer_aim_active = true
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.keycode in [KEY_W, KEY_A, KEY_S, KEY_D, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT]:
			pointer_aim_active = false
		match event.keycode:
			KEY_SPACE:
				_trigger_dodge()
			KEY_Q:
				_trigger_skill()
	elif event is InputEventMouseButton and event.pressed:
		pointer_aim_active = true
		if event.button_index == MOUSE_BUTTON_LEFT:
			_request_attack()
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			_trigger_dodge()


func _get_cast_angle(force_cursor: bool) -> float:
	if force_cursor or pointer_aim_active:
		var dir := aim_world - player_pos
		dir.y = 0.0
		if dir.length_squared() > 0.04:
			return atan2(dir.x, dir.z)
	var mv := _get_move_vector()
	return atan2(mv.x, mv.z) if mv.length_squared() > 0.01 else facing_angle


func _request_attack() -> void:
	if dodge_timer > 0.0:
		return
	if attack_cd > 0.0:
		attack_buffer = 0.18
		return
	_execute_attack()


func _execute_attack() -> void:
	facing_angle = _get_cast_angle(true)
	combo_step = (combo_step + 1) % 3
	var ap := _active_ap()
	if ap:
		var anim := "Spellcast_Shoot" if (current_job == JobClass.MAGE or current_job == JobClass.CLERIC) else (
			["Dualwield_Melee_Attack_Slice", "Dualwield_Melee_Attack_Chop", "Dualwield_Melee_Attack_Stab"][combo_step]
			if current_job == JobClass.ASSASSIN
			else ["1H_Melee_Attack_Slice_Horizontal", "1H_Melee_Attack_Slice_Diagonal", "1H_Melee_Attack_Chop"][combo_step]
		)
		if ap.has_animation(anim):
			ap.play(anim, 0.04, 1.75)
	busy_timer = 0.28
	attack_cd = 0.22


func _trigger_dodge() -> void:
	if dodge_timer > 0.0:
		return
	# Instant Roll-Cancel!
	attack_buffer = 0.0
	attack_cd = 0.0
	var mv := _get_move_vector()
	var a := atan2(mv.x, mv.z) if mv.length_squared() > 0.01 else _get_cast_angle(false)
	dodge_dir = Vector3(sin(a), 0.0, cos(a))
	facing_angle = a
	var ap := _active_ap()
	if ap and ap.has_animation("Jump_Full_Short"):
		ap.play("Jump_Full_Short", 0.03, 1.95)
	dodge_timer = dodge_duration
	busy_timer = dodge_duration


func _trigger_skill() -> void:
	var base_angle := _get_cast_angle(false)
	facing_angle = base_angle
	var ap := _active_ap()
	if ap:
		var anim := "2H_Melee_Attack_Spin" if current_job == JobClass.SWORDSMAN else ("Throw" if current_job == JobClass.ASSASSIN else "Spellcast_Raise")
		if ap.has_animation(anim):
			ap.play(anim, 0.04, 1.6)
	busy_timer = 0.34
	for a in [base_angle - 0.24, base_angle, base_angle + 0.24]:
		var orb := MeshInstance3D.new()
		orb.mesh = SphereMesh.new()
		orb.scale = Vector3.ONE * 0.30
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color("#34d399") if current_job == JobClass.ASSASSIN else (Color("#fde047") if current_job == JobClass.CLERIC else Color("#38bdf8"))
		orb.material_override = mat
		orb.position = player_pos + Vector3(sin(a) * 0.7, 1.0, cos(a) * 0.7)
		world_root.add_child(orb)
		projectiles.append({"node": orb, "dir": Vector3(sin(a), 0.0, cos(a)), "life": 1.3})


func _get_move_vector() -> Vector3:
	var v := Vector3.ZERO
	if Input.is_action_pressed("move_up"):
		v += ISO_UP
	if Input.is_action_pressed("move_down"):
		v -= ISO_UP
	if Input.is_action_pressed("move_right"):
		v += ISO_RIGHT
	if Input.is_action_pressed("move_left"):
		v -= ISO_RIGHT
	return v.normalized() if v.length_squared() > 0.001 else Vector3.ZERO


func _process(delta: float) -> void:
	if attack_cd > 0.0:
		attack_cd -= delta
	if busy_timer > 0.0:
		busy_timer -= delta
	if attack_buffer > 0.0:
		attack_buffer -= delta
		if attack_cd <= 0.0 and dodge_timer <= 0.0:
			attack_buffer = 0.0
			_execute_attack()

	var mouse_vp := get_viewport().get_mouse_position() / float(pixel_shrink)
	var hit = Plane(Vector3.UP, 0.0).intersects_ray(camera.project_ray_origin(mouse_vp), camera.project_ray_normal(mouse_vp))
	if hit != null:
		aim_world = hit
		reticle.position = Vector3(aim_world.x, 0.06, aim_world.z)

	if dodge_timer > 0.0:
		dodge_timer = maxf(0.0, dodge_timer - delta)
		var t := 1.0 - (dodge_timer / dodge_duration)
		var roll_speed := 12.6 * sin(minf(1.0, t) * PI * 0.85 + 0.15)
		player_pos += dodge_dir * roll_speed * delta
		var spin := t * TAU
		var hop := sin(t * PI) * 0.28
		visual_pivot.rotation.x = spin
		visual_pivot.position.y = 0.72 - cos(spin) * 0.72 + hop
		if dodge_timer <= 0.0:
			visual_pivot.rotation.x = 0.0
			visual_pivot.position.y = 0.0
	elif busy_timer <= 0.0:
		var mv := _get_move_vector()
		if mv.length_squared() > 0.01:
			player_pos += mv * (7.0 if current_job == JobClass.ASSASSIN else 6.4) * delta
			facing_angle = lerp_angle(facing_angle, atan2(mv.x, mv.z), clampf(delta * 18.0, 0.0, 1.0))
			_play_run()
		else:
			if pointer_aim_active:
				var to_aim := aim_world - player_pos
				if to_aim.length_squared() > 0.08:
					facing_angle = lerp_angle(facing_angle, atan2(to_aim.x, to_aim.z), clampf(delta * 8.0, 0.0, 1.0))
			_play_idle()

	player_pos.x = clampf(player_pos.x, -15.5, 15.5)
	player_pos.z = clampf(player_pos.z, -14.0, 14.0)
	hero_root.position = player_pos
	hero_root.rotation.y = facing_angle

	for i in range(projectiles.size() - 1, -1, -1):
		var p: Dictionary = projectiles[i]
		p["life"] -= delta
		var node: Node3D = p["node"]
		node.position += p["dir"] * 14.5 * delta
		if p["life"] <= 0.0:
			node.queue_free()
			projectiles.remove_at(i)

	var desired := player_pos + CAM_OFFSET
	camera.position = camera.position.lerp(desired, 1.0 - exp(-9.0 * delta))
	camera.look_at(player_pos + Vector3(0.0, 0.72, 0.0), Vector3.UP)
