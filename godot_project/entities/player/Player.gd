class_name Player
extends CharacterBody2D
## 《雲霧島之歌》普通人主角控制器（Godot 4.8）
## 具備：郊狼時間、跳躍緩衝、可變跳高、6 關節 11 層紙娃娃、摺疊報紙／樹枝手感、丟石頭、吐口水、下班衝刺！

const BASE_SPEED := 285.0
const JUMP_VELOCITY := -590.0
const GRAVITY := 1420.0
const COYOTE_TIME := 0.12
const JUMP_BUFFER_TIME := 0.12

var paper_doll: PaperDoll
var camera: Camera2D
var facing: float = 1.0
var coyote_timer: float = 0.0
var jump_buffer_timer: float = 0.0

var attack_cd: float = 0.0
var stone_cd: float = 0.0
var spit_cd: float = 0.0
var dash_timer: float = 0.0
var dash_cd: float = 0.0
var shake_strength: float = 0.0

var dash_trail_timer: float = 0.0

func _ready() -> void:
	# 角色身體碰撞箱
	var col := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(40, 86)
	col.shape = rect
	col.position = Vector2(0, -43)
	add_child(col)

	# 掛載 11 層紙娃娃骨架
	paper_doll = PaperDoll.new()
	paper_doll.name = "PaperDoll"
	add_child(paper_doll)

	# 平滑跟隨鏡頭
	camera = Camera2D.new()
	camera.position = Vector2(0, -90)
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 7.5
	camera.limit_left = -200
	camera.limit_right = 2400
	camera.limit_top = -120
	camera.limit_bottom = 720
	add_child(camera)

func _physics_process(delta: float) -> void:
	# 冷卻計時
	attack_cd = maxf(0.0, attack_cd - delta)
	stone_cd = maxf(0.0, stone_cd - delta)
	spit_cd = maxf(0.0, spit_cd - delta)
	dash_cd = maxf(0.0, dash_cd - delta)
	if dash_timer > 0.0:
		dash_timer = maxf(0.0, dash_timer - delta)
		dash_trail_timer -= delta
		if dash_trail_timer <= 0.0 and absf(velocity.x) > 80.0:
			dash_trail_timer = 0.08
			_spawn_burst_particles(global_position + Vector2(-facing * 18, -32), Color(0.95, 0.98, 1.0, 0.8), 3)

	# 重力與郊狼時間
	if is_on_floor():
		coyote_timer = COYOTE_TIME
	else:
		coyote_timer = maxf(0.0, coyote_timer - delta)
		velocity.y = minf(980.0, velocity.y + GRAVITY * delta)

	# 跳躍緩衝
	if Input.is_action_just_pressed("jump"):
		if Input.is_action_pressed("move_down") and is_on_floor():
			position.y += 4.0 # 單向木平台下跳！
		else:
			jump_buffer_timer = JUMP_BUFFER_TIME
	else:
		jump_buffer_timer = maxf(0.0, jump_buffer_timer - delta)

	if jump_buffer_timer > 0.0 and coyote_timer > 0.0:
		var boost := 1.08 if dash_timer > 0.0 else 1.0
		velocity.y = JUMP_VELOCITY * boost
		coyote_timer = 0.0
		jump_buffer_timer = 0.0

	# 可變跳躍高度（提早放開空白鍵就跳矮一點，手感超靈敏！）
	if Input.is_action_just_released("jump") and velocity.y < -180.0:
		velocity.y *= 0.52

	# 左右移動
	var dir := Input.get_axis("move_left", "move_right")
	var speed := BASE_SPEED * (1.35 if dash_timer > 0.0 else 1.0)
	if dir != 0.0:
		facing = signf(dir)
		paper_doll.scale.x = absf(paper_doll.scale.x) * facing
		velocity.x = move_toward(velocity.x, dir * speed, 2400.0 * delta)
	else:
		velocity.x = move_toward(velocity.x, 0.0, 2200.0 * delta)

	move_and_slide()

	# 同步紙娃娃動畫狀態
	paper_doll.is_moving = absf(velocity.x) > 18.0
	paper_doll.is_grounded = is_on_floor()
	paper_doll.vertical_vel = velocity.y
	paper_doll.dash_active = dash_timer > 0.0

	# 戰鬥與普通人三大技能輸入
	if Input.is_action_just_pressed("attack_basic") and attack_cd <= 0.0:
		_do_basic_attack()
	elif Input.is_action_just_pressed("skill_1") and stone_cd <= 0.0:
		_do_throw_stone()
	elif Input.is_action_just_pressed("skill_2") and spit_cd <= 0.0:
		_do_spit()
	elif Input.is_action_just_pressed("skill_3") and dash_cd <= 0.0:
		_do_off_work_dash()

	# 鏡頭微震衰減
	if shake_strength > 0.0:
		shake_strength = maxf(0.0, shake_strength - delta * 24.0)
		camera.offset = Vector2(randf_range(-shake_strength, shake_strength), randf_range(-shake_strength, shake_strength))
	else:
		camera.offset = Vector2.ZERO

func _do_basic_attack() -> void:
	var w: Dictionary = GameState.get_current_weapon_data()
	attack_cd = float(w["cooldown"])
	paper_doll.trigger_attack()
	_spawn_burst_particles(global_position + Vector2(facing * 48, -46), w["particle_color"], 7)

	# 檢查前方攻擊範圍內的稻草人／敵人
	var reach := float(w["range"])
	var atk := GameState.get_attack_power()
	for node in get_tree().get_nodes_in_group("damageable"):
		if node is Node2D and node.has_method("take_hit"):
			var dx: float = (node.global_position.x - global_position.x) * facing
			var dy: float = absf(node.global_position.y - global_position.y)
			if dx >= -16.0 and dx <= reach and dy <= 85.0:
				var wname := String(w["name"])
				node.take_hit(atk, facing, false, "🗞️" if wname.contains("報紙") else "🌿")
				shake_strength = 4.5
				_brief_hitstop()

func _do_throw_stone() -> void:
	stone_cd = 0.55
	paper_doll.trigger_throw()
	var proj := CommonerProjectile.new()
	proj.setup(CommonerProjectile.Kind.STONE, global_position + Vector2(facing * 26, -56), facing, GameState.get_attack_power())
	get_tree().current_scene.add_child(proj)

func _do_spit() -> void:
	spit_cd = 0.9
	paper_doll.trigger_spit()
	var proj := CommonerProjectile.new()
	proj.setup(CommonerProjectile.Kind.SPIT, global_position + Vector2(facing * 22, -62), facing, GameState.get_attack_power())
	get_tree().current_scene.add_child(proj)

func _do_off_work_dash() -> void:
	dash_timer = 6.0
	dash_cd = 8.0
	_spawn_burst_particles(global_position + Vector2(0, -34), Color("#ffeaa7"), 12)
	var lbl := Label.new()
	lbl.text = "💨 下班衝刺！移速 +35%（6秒）"
	lbl.global_position = global_position + Vector2(-95, -135)
	lbl.add_theme_font_size_override("font_size", 16)
	lbl.add_theme_color_override("font_color", Color("#ffeaa7"))
	lbl.add_theme_color_override("font_outline_color", Color("#3b1c0a"))
	lbl.add_theme_constant_override("outline_size", 4)
	get_tree().current_scene.add_child(lbl)
	var tw := create_tween()
	tw.tween_property(lbl, "global_position:y", lbl.global_position.y - 40.0, 1.1)
	tw.parallel().tween_property(lbl, "modulate:a", 0.0, 1.1)
	tw.tween_callback(lbl.queue_free)

func _brief_hitstop() -> void:
	Engine.time_scale = 0.15
	await get_tree().create_timer(0.032, true, false, true).timeout
	Engine.time_scale = 1.0

func _spawn_burst_particles(pos: Vector2, color: Color, count: int) -> void:
	var p := CPUParticles2D.new()
	p.global_position = pos
	p.one_shot = true
	p.explosiveness = 0.92
	p.amount = count
	p.lifetime = 0.36
	p.direction = Vector2(facing, -0.5).normalized()
	p.spread = 55.0
	p.initial_velocity_min = 90.0
	p.initial_velocity_max = 220.0
	p.gravity = Vector2(0, 480)
	p.scale_amount_min = 4.0
	p.scale_amount_max = 8.0
	p.color = color
	get_tree().current_scene.add_child(p)
	p.emitting = true
	get_tree().create_timer(0.6).timeout.connect(p.queue_free)
