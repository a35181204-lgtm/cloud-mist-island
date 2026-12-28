extends Control
## 《雲霧島之歌》明亮奇幻童話 3D 轉像素 ARPG 比例實測 (Godot 4.8)
## 支援方案 A (Q 版 3 頭身 KayKit) 與方案 B (修長 4.5 頭身 Quaternius) 單獨／並排對比、
## WASD 等角移動 + 滑鼠瞄準連斬 + 空白鍵翻滾 + Q 星光火球(PoE 輔助寶石) + E 即時換裝。

enum ShowcaseMode { BOTH, CHIBI, TALL }

const ISO_UP := Vector3(-0.70710678, 0.0, -0.70710678)
const ISO_RIGHT := Vector3(0.70710678, 0.0, -0.70710678)
const CAM_OFFSET := Vector3(14.0, 15.5, 14.0)

var showcase_mode: ShowcaseMode = ShowcaseMode.BOTH
var pixel_shrink: int = 2 # 2 = 360p, 3 = 240p/270p, 1 = HD
var player_pos := Vector3(0.0, 0.0, 1.5)
var aim_world := Vector3(2.0, 0.0, 1.5)
var facing_angle := 0.0
var dodge_timer := 0.0
var dodge_dir := Vector3(0.0, 0.0, 1.0)
var attack_cd := 0.0
var busy_timer := 0.0
var combo_step := 0

var chibi_preset_idx := 0
var tall_preset_idx := 0
var gem_multishot := true
var gem_ice_chain := true

var viewport_container: SubViewportContainer
var sub_viewport: SubViewport
var world_root: Node3D
var camera: Camera3D
var reticle: MeshInstance3D
var toast_label: Label

var chibi_root: Node3D
var chibi_knight: Node3D
var chibi_mage: Node3D
var chibi_knight_ap: AnimationPlayer
var chibi_mage_ap: AnimationPlayer

var tall_root: Node3D
var tall_knight: Node3D
var tall_ap: AnimationPlayer
var tall_weapons: Dictionary = {}
var tall_helmets: Dictionary = {}

var projectiles: Array[Dictionary] = []
var slashes: Array[Dictionary] = []


func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_build_viewport_and_world()
	_build_hud()
	_load_town_and_heroes()
	_apply_showcase_mode(ShowcaseMode.BOTH)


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

	# Bright sunlit fairytale WorldEnvironment
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#a7e4f8")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#fff9e6")
	env.ambient_light_energy = 0.72
	var we := WorldEnvironment.new()
	we.environment = env
	world_root.add_child(we)

	# Warm sunlight
	var sun := DirectionalLight3D.new()
	sun.light_color = Color("#fff4d4")
	sun.light_energy = 1.45
	sun.shadow_enabled = true
	sun.rotation_degrees = Vector3(-52.0, 38.0, 0.0)
	world_root.add_child(sun)

	# Orthographic Isometric Camera
	camera = Camera3D.new()
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.size = 13.8
	camera.near = 0.5
	camera.far = 90.0
	camera.position = CAM_OFFSET
	world_root.add_child(camera)
	camera.look_at(Vector3(0.0, 0.75, 0.0), Vector3.UP)

	# Sunlit meadow + cobblestone plaza ground
	var ground_mesh := PlaneMesh.new()
	ground_mesh.size = Vector2(52.0, 52.0)
	var ground_mat := StandardMaterial3D.new()
	ground_mat.albedo_color = Color("#79be5b")
	ground_mat.roughness = 0.96
	var ground := MeshInstance3D.new()
	ground.mesh = ground_mesh
	ground.material_override = ground_mat
	world_root.add_child(ground)

	var plaza := MeshInstance3D.new()
	var plaza_mesh := CylinderMesh.new()
	plaza_mesh.top_radius = 8.2
	plaza_mesh.bottom_radius = 8.4
	plaza_mesh.height = 0.06
	var plaza_mat := StandardMaterial3D.new()
	plaza_mat.albedo_color = Color("#e4d2b1")
	plaza_mat.roughness = 0.95
	plaza.mesh = plaza_mesh
	plaza.material_override = plaza_mat
	plaza.position.y = 0.01
	world_root.add_child(plaza)

	# Ground aim reticle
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
	top_bar.add_theme_constant_override("separation", 8)
	hud.add_child(top_bar)

	var btn_both := Button.new()
	btn_both.text = "A+B 並排同框 (Tab)"
	btn_both.pressed.connect(func(): _apply_showcase_mode(ShowcaseMode.BOTH))
	top_bar.add_child(btn_both)

	var btn_a := Button.new()
	btn_a.text = "方案 A: Q版 3頭身"
	btn_a.pressed.connect(func(): _apply_showcase_mode(ShowcaseMode.CHIBI))
	top_bar.add_child(btn_a)

	var btn_b := Button.new()
	btn_b.text = "方案 B: 修長 4.5頭身"
	btn_b.pressed.connect(func(): _apply_showcase_mode(ShowcaseMode.TALL))
	top_bar.add_child(btn_b)

	var btn_px := Button.new()
	btn_px.text = "切換像素倍率 (360p/240p/HD)"
	btn_px.pressed.connect(_cycle_pixel_mode)
	top_bar.add_child(btn_px)

	var btn_eq := Button.new()
	btn_eq.text = "即時換裝 (E)"
	btn_eq.pressed.connect(_cycle_equipment)
	top_bar.add_child(btn_eq)

	toast_label = Label.new()
	toast_label.position = Vector2(16, 56)
	toast_label.text = "WASD 移動 · 滑鼠瞄準左鍵連斬 · Space/右鍵 翻滾 · Q 星光火球 · E 換裝 · Tab 切換比例"
	toast_label.add_theme_color_override("font_color", Color("#fef9c3"))
	toast_label.add_theme_color_override("font_outline_color", Color("#1e1b2e"))
	toast_label.add_theme_constant_override("outline_size", 4)
	hud.add_child(toast_label)


func _load_glb(path: String) -> Node3D:
	if not ResourceLoader.exists(path):
		return null
	var packed := load(path) as PackedScene
	if packed == null:
		return null
	return packed.instantiate() as Node3D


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
			var local_box := mi.mesh.get_aabb()
			var rel_xf := root.global_transform.affine_inverse() * mi.global_transform
			var world_box := rel_xf * local_box
			if first:
				result = world_box
				first = false
			else:
				result = result.merge(world_box)
	return result


func _load_town_and_heroes() -> void:
	# Place cozy CC0 fairytale village props around the plaza
	var props := [
		["res://assets/models/town/Inn.glb", 6.2, Vector3(-9.2, 0.0, -9.2), 0.56],
		["res://assets/models/town/Blacksmith.glb", 5.4, Vector3(2.8, 0.0, -11.4), -0.25],
		["res://assets/models/town/Mill.glb", 8.2, Vector3(11.4, 0.0, -10.8), -0.78],
		["res://assets/models/town/Bonfire_Lit.glb", 1.35, Vector3(0.0, 0.0, -3.2), 0.0],
		["res://assets/models/town/MarketStand_1.glb", 2.9, Vector3(-5.8, 0.0, -3.4), 0.78],
		["res://assets/models/town/Tree1.glb", 6.2, Vector3(7.5, 0.0, -13.5), 1.4],
		["res://assets/models/town/Tree2.glb", 5.8, Vector3(-13.2, 0.0, -2.5), 0.8],
		["res://assets/models/town/Tree1.glb", 6.0, Vector3(14.0, 0.0, 3.5), 2.1],
	]
	for item in props:
		var inst := _load_glb(item[0])
		if inst:
			world_root.add_child(inst)
			_normalize_height(inst, item[1])
			inst.position.x = item[2].x
			inst.position.z = item[2].z
			inst.rotation.y = item[3]

	# Option A: KayKit 3-Head Q-Chibi Hero
	chibi_root = Node3D.new()
	world_root.add_child(chibi_root)
	chibi_knight = _load_glb("res://assets/models/heroes/kaykit_knight.glb")
	if chibi_knight:
		chibi_root.add_child(chibi_knight)
		_normalize_height(chibi_knight, 1.72)
		chibi_knight_ap = chibi_knight.find_child("AnimationPlayer", true, false) as AnimationPlayer
	chibi_mage = _load_glb("res://assets/models/heroes/kaykit_mage.glb")
	if chibi_mage:
		chibi_root.add_child(chibi_mage)
		_normalize_height(chibi_mage, 1.72)
		chibi_mage.visible = false
		chibi_mage_ap = chibi_mage.find_child("AnimationPlayer", true, false) as AnimationPlayer

	# Option B: Quaternius 4.5-Head Adventurer Knight + BoneAttachment3D gear
	tall_root = Node3D.new()
	world_root.add_child(tall_root)
	tall_knight = _load_glb("res://assets/models/heroes/quaternius_knight.glb")
	if tall_knight:
		tall_root.add_child(tall_knight)
		_normalize_height(tall_knight, 2.08)
		# Recolor dark base iron into bright fairytale silver-blue knight palette
		for mi in tall_knight.find_children("*", "MeshInstance3D", true, false):
			var mesh_node := mi as MeshInstance3D
			if mesh_node and mesh_node.mesh:
				for s in mesh_node.mesh.get_surface_count():
					var orig := mesh_node.get_active_material(s)
					if orig is StandardMaterial3D:
						var dup := orig.duplicate() as StandardMaterial3D
						var nm := dup.resource_name.to_lower()
						if nm.contains("armor"):
							dup.albedo_color = Color("#5b9bd5")
						elif nm.contains("boot"):
							dup.albedo_color = Color("#9c6644")
						elif nm.contains("skin"):
							dup.albedo_color = Color("#f4c29f")
						dup.roughness = 0.82
						dup.metallic = 0.08
						mesh_node.set_surface_override_material(s, dup)
		tall_ap = tall_knight.find_child("AnimationPlayer", true, false) as AnimationPlayer
		var skel := tall_knight.find_child("Skeleton3D", true, false) as Skeleton3D
		if skel:
			var hand_att := BoneAttachment3D.new()
			hand_att.bone_name = "MiddleHand.R"
			skel.add_child(hand_att)
			for pair in [["sword", "res://assets/models/weapons/q_sword.glb", 0.0125], ["katana", "res://assets/models/weapons/q_katana.glb", 0.0125], ["axe", "res://assets/models/weapons/q_axe_golden.glb", 0.016]]:
				var w := _load_glb(pair[1])
				if w:
					w.scale = Vector3.ONE * pair[2]
					w.position = Vector3(0.0, 0.0022, 0.0)
					w.rotation_degrees = Vector3(90.0, 0.0, 0.0)
					w.visible = false
					hand_att.add_child(w)
					tall_weapons[pair[0]] = w

			var head_att := BoneAttachment3D.new()
			head_att.bone_name = "Head"
			skel.add_child(head_att)
			for pair in [["h1", "res://assets/models/weapons/q_helmet1.glb", 0.0118, 0.0082], ["h2", "res://assets/models/weapons/q_helmet2.glb", 0.0118, 0.0082], ["crown", "res://assets/models/weapons/q_crown.glb", 0.0115, 0.0128]]:
				var h := _load_glb(pair[1])
				if h:
					h.scale = Vector3.ONE * pair[2]
					h.position = Vector3(0.0, pair[3], 0.0005)
					h.visible = false
					head_att.add_child(h)
					tall_helmets[pair[0]] = h

	_apply_equipment()
	_play_idle()


func _apply_showcase_mode(mode: ShowcaseMode) -> void:
	showcase_mode = mode
	if chibi_root:
		chibi_root.visible = (mode == ShowcaseMode.BOTH or mode == ShowcaseMode.CHIBI)
	if tall_root:
		tall_root.visible = (mode == ShowcaseMode.BOTH or mode == ShowcaseMode.TALL)


func _cycle_pixel_mode() -> void:
	pixel_shrink = 3 if pixel_shrink == 2 else (1 if pixel_shrink == 3 else 2)
	viewport_container.stretch_shrink = pixel_shrink
	var smat := viewport_container.material as ShaderMaterial
	if smat:
		smat.set_shader_parameter("enable_pixel_fx", pixel_shrink > 1)


func _cycle_equipment() -> void:
	chibi_preset_idx = (chibi_preset_idx + 1) % 3
	tall_preset_idx = (tall_preset_idx + 1) % 3
	_apply_equipment()


func _apply_equipment() -> void:
	if chibi_knight and chibi_mage:
		var use_mage := (chibi_preset_idx == 2)
		chibi_knight.visible = not use_mage
		chibi_mage.visible = use_mage
		if not use_mage:
			for n in ["1H_Sword", "2H_Sword", "Badge_Shield", "Spike_Shield", "Round_Shield", "Rectangle_Shield"]:
				var node := chibi_knight.find_child(n, true, false) as Node3D
				if node:
					node.visible = false
			var show_list := ["1H_Sword", "Badge_Shield"] if chibi_preset_idx == 0 else ["2H_Sword"]
			for n in show_list:
				var node := chibi_knight.find_child(n, true, false) as Node3D
				if node:
					node.visible = true

	for w in tall_weapons.values():
		w.visible = false
	for h in tall_helmets.values():
		h.visible = false
	var w_keys := ["sword", "katana", "axe"]
	var h_keys := ["h1", "h2", "crown"]
	if tall_weapons.has(w_keys[tall_preset_idx]):
		tall_weapons[w_keys[tall_preset_idx]].visible = true
	if tall_helmets.has(h_keys[tall_preset_idx]):
		tall_helmets[h_keys[tall_preset_idx]].visible = true


func _play_on(ap: AnimationPlayer, anim_name: String, speed := 1.0) -> void:
	if ap == null:
		return
	if ap.has_animation(anim_name) and ap.current_animation != anim_name:
		ap.play(anim_name, 0.1, speed)


func _play_idle() -> void:
	var ap_a := chibi_mage_ap if chibi_preset_idx == 2 else chibi_knight_ap
	_play_on(ap_a, "Idle", 1.0)
	_play_on(tall_ap, "HumanArmature|Idle_swordRight", 1.0)


func _play_run() -> void:
	var ap_a := chibi_mage_ap if chibi_preset_idx == 2 else chibi_knight_ap
	_play_on(ap_a, "Running_A", 1.15)
	_play_on(tall_ap, "HumanArmature|Run_swordRight", 1.12)


var pointer_aim_active := false
var dodge_duration := 0.44


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion:
		pointer_aim_active = true
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.keycode in [KEY_W, KEY_A, KEY_S, KEY_D, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT]:
			pointer_aim_active = false
		match event.keycode:
			KEY_TAB:
				_apply_showcase_mode(((int(showcase_mode) + 1) % 3) as ShowcaseMode)
			KEY_E:
				_cycle_equipment()
			KEY_SPACE:
				_trigger_dodge()
			KEY_Q:
				_trigger_fireball()
	elif event is InputEventMouseButton and event.pressed:
		pointer_aim_active = true
		if event.button_index == MOUSE_BUTTON_LEFT:
			_trigger_attack()
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			_trigger_dodge()


func _get_cast_angle(force_cursor: bool) -> float:
	if force_cursor or pointer_aim_active:
		var dir := aim_world - player_pos
		dir.y = 0.0
		if dir.length_squared() > 0.04:
			return atan2(dir.x, dir.z)
	var mv := _get_move_vector()
	if mv.length_squared() > 0.01:
		return atan2(mv.x, mv.z)
	return facing_angle


func _trigger_attack() -> void:
	if attack_cd > 0.0 or dodge_timer > 0.0:
		return
	facing_angle = _get_cast_angle(true)
	combo_step = (combo_step + 1) % 3
	var ap_a := chibi_mage_ap if chibi_preset_idx == 2 else chibi_knight_ap
	if ap_a:
		var anim_a := "Spellcast_Shoot" if chibi_preset_idx == 2 else (["1H_Melee_Attack_Slice_Horizontal", "1H_Melee_Attack_Slice_Diagonal", "1H_Melee_Attack_Chop"][combo_step])
		if ap_a.has_animation(anim_a):
			ap_a.play(anim_a, 0.05, 1.55)
	if tall_ap:
		var anim_b := "HumanArmature|swordAttackJump" if combo_step == 2 else "HumanArmature|Run_swordAttack"
		if tall_ap.has_animation(anim_b):
			tall_ap.play(anim_b, 0.05, 1.6)
	busy_timer = 0.34
	attack_cd = 0.28


func _trigger_dodge() -> void:
	if dodge_timer > 0.0:
		return
	var mv := _get_move_vector()
	var a := atan2(mv.x, mv.z) if mv.length_squared() > 0.01 else _get_cast_angle(false)
	dodge_dir = Vector3(sin(a), 0.0, cos(a))
	facing_angle = a
	var ap_a := chibi_mage_ap if chibi_preset_idx == 2 else chibi_knight_ap
	if ap_a and ap_a.has_animation("Jump_Full_Short"):
		ap_a.play("Jump_Full_Short", 0.04, 1.85)
	if tall_ap and tall_ap.has_animation("HumanArmature|Roll_sword"):
		var clip_len := tall_ap.get_animation("HumanArmature|Roll_sword").length
		tall_ap.play("HumanArmature|Roll_sword", 0.04, maxf(1.2, clip_len / dodge_duration))
	dodge_timer = dodge_duration
	busy_timer = dodge_duration


func _trigger_fireball() -> void:
	var base_angle := _get_cast_angle(false)
	facing_angle = base_angle
	var angles := [base_angle - 0.24, base_angle, base_angle + 0.24] if gem_multishot else [base_angle]
	for a in angles:
		var orb := MeshInstance3D.new()
		orb.mesh = SphereMesh.new()
		orb.scale = Vector3.ONE * 0.32
		var mat := StandardMaterial3D.new()
		mat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
		mat.albedo_color = Color("#38bdf8") if gem_ice_chain else Color("#fb923c")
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

	# Raycast mouse cursor onto ground plane y=0
	var mouse_vp := get_viewport().get_mouse_position() / float(pixel_shrink)
	var ray_origin := camera.project_ray_origin(mouse_vp)
	var ray_dir := camera.project_ray_normal(mouse_vp)
	var ground_plane := Plane(Vector3.UP, 0.0)
	var hit = ground_plane.intersects_ray(ray_origin, ray_dir)
	if hit != null:
		aim_world = hit
		reticle.position = Vector3(aim_world.x, 0.06, aim_world.z)

	if dodge_timer > 0.0:
		dodge_timer = maxf(0.0, dodge_timer - delta)
		var t := 1.0 - (dodge_timer / dodge_duration)
		var roll_speed := 12.2 * sin(minf(1.0, t) * PI * 0.85 + 0.15)
		player_pos += dodge_dir * roll_speed * delta
		if chibi_knight and chibi_mage:
			var spin := t * TAU
			var hop := sin(t * PI) * 0.28
			chibi_knight.rotation.x = spin
			chibi_knight.position.y = 0.72 - cos(spin) * 0.72 + hop
			chibi_mage.rotation.x = spin
			chibi_mage.position.y = 0.72 - cos(spin) * 0.72 + hop
		if dodge_timer <= 0.0 and chibi_knight and chibi_mage:
			chibi_knight.rotation.x = 0.0
			chibi_knight.position.y = 0.0
			chibi_mage.rotation.x = 0.0
			chibi_mage.position.y = 0.0
	elif busy_timer <= 0.0:
		var mv := _get_move_vector()
		if mv.length_squared() > 0.01:
			player_pos += mv * 6.2 * delta
			facing_angle = lerp_angle(facing_angle, atan2(mv.x, mv.z), clampf(delta * 16.0, 0.0, 1.0))
			_play_run()
		else:
			if pointer_aim_active:
				var to_aim := aim_world - player_pos
				if to_aim.length_squared() > 0.08:
					facing_angle = lerp_angle(facing_angle, atan2(to_aim.x, to_aim.z), clampf(delta * 8.0, 0.0, 1.0))
			_play_idle()

	player_pos.x = clampf(player_pos.x, -15.5, 15.5)
	player_pos.z = clampf(player_pos.z, -14.0, 14.0)

	if showcase_mode == ShowcaseMode.BOTH:
		chibi_root.position = player_pos + Vector3(-0.85, 0.0, 0.85)
		tall_root.position = player_pos + Vector3(0.85, 0.0, -0.85)
	else:
		chibi_root.position = player_pos
		tall_root.position = player_pos
	chibi_root.rotation.y = facing_angle
	tall_root.rotation.y = facing_angle

	# Update projectiles
	for i in range(projectiles.size() - 1, -1, -1):
		var p: Dictionary = projectiles[i]
		p["life"] -= delta
		var node: Node3D = p["node"]
		node.position += p["dir"] * 14.0 * delta
		if p["life"] <= 0.0:
			node.queue_free()
			projectiles.remove_at(i)

	# Smooth camera follow with texel snapping
	var desired := player_pos + CAM_OFFSET
	camera.position = camera.position.lerp(desired, 1.0 - exp(-8.5 * delta))
	camera.look_at(player_pos + Vector3(0.0, 0.75, 0.0), Vector3.UP)
