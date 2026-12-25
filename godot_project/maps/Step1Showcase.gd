extends Node2D
## 《雲霧島之歌》第 1 步展示場景：
## 1. Godot 4.8 原生三層視差背景（遠景天空中央山脈 → 中景台中公園湖心亭 → 近景石板草地步道）
## 2. 11 層獨立紙娃娃普通人主角（含摺疊報紙／路邊樹枝、丟石頭、吐口水、下班衝刺）
## 3. 兩隻台灣斗笠訓練稻草人木樁

func _ready() -> void:
	# === 第 1 層：遠景（天空、雲霧、中央山脈，視差 0.15x）===
	var far_parallax := Parallax2D.new()
	far_parallax.name = "FarSkyParallax"
	far_parallax.scroll_scale = Vector2(0.15, 0.0)
	far_parallax.repeat_size = Vector2(1280, 0)
	far_parallax.repeat_times = 3
	far_parallax.z_index = -30
	add_child(far_parallax)

	var far_sp := Sprite2D.new()
	far_sp.texture = load("res://assets/maps/taichung_park/01_far_sky_mountains.png")
	far_sp.centered = false
	far_parallax.add_child(far_sp)

	# === 第 2 層：中景（台中公園湖心亭、紅拱橋、垂柳燈籠，視差 0.45x）===
	var mid_parallax := Parallax2D.new()
	mid_parallax.name = "MidPavilionParallax"
	mid_parallax.scroll_scale = Vector2(0.45, 0.0)
	mid_parallax.repeat_size = Vector2(1280, 0)
	mid_parallax.repeat_times = 3
	mid_parallax.z_index = -20
	add_child(mid_parallax)

	var mid_sp := Sprite2D.new()
	mid_sp.texture = load("res://assets/maps/taichung_park/02_mid_pavilion_buildings.png")
	mid_sp.centered = false
	mid_sp.position = Vector2(0, -145)
	mid_parallax.add_child(mid_sp)

	# === 第 3 層：近景道路與物理地面（視差 1.0x）===
	var near_layer := Node2D.new()
	near_layer.name = "NearRoadLayer"
	near_layer.z_index = -5
	add_child(near_layer)

	var road_tex: Texture2D = load("res://assets/maps/taichung_park/03_near_park_road.png")
	for i in range(-1, 3):
		var road_sp := Sprite2D.new()
		road_sp.texture = road_tex
		road_sp.centered = false
		road_sp.position = Vector2(i * 1280, 0)
		near_layer.add_child(road_sp)

	# 主地面物理碰撞箱（精準對齊近景石板步道 y = 552）
	var ground_body := StaticBody2D.new()
	ground_body.name = "GroundCollider"
	var ground_shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(3600, 180)
	ground_shape.shape = rect
	ground_shape.position = Vector2(1100, 642)
	ground_body.add_child(ground_shape)
	add_child(ground_body)

	# 兩座可單向上跳／按 下+Space 下跳的湖畔木棧道平台
	_add_one_way_platform(Vector2(620, 420), 240.0)
	_add_one_way_platform(Vector2(1020, 340), 260.0)

	# === 練習對象：兩隻台灣斗笠訓練稻草人 ===
	for dx in [720.0, 1180.0]:
		var dummy := TrainingDummy.new()
		dummy.global_position = Vector2(dx, 552)
		dummy.add_to_group("damageable")
		add_child(dummy)

	# === 主角：11 層紙娃娃普通人 ===
	var player := Player.new()
	player.name = "Player"
	player.global_position = Vector2(440, 540)
	add_child(player)

	# === 分層開關與試穿 UI ===
	var ui := preload("res://ui/Step1InspectorUI.gd").new()
	add_child(ui)
	ui.setup(player, far_parallax, mid_parallax, near_layer)

func _add_one_way_platform(center: Vector2, width: float) -> void:
	var body := StaticBody2D.new()
	body.global_position = center
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(width, 16)
	shape.shape = rect
	shape.one_way_collision = true
	body.add_child(shape)

	# 簡潔木板視覺（未來可用 TileMapLayer 替換）
	var plank := ColorRect.new()
	plank.color = Color("#8c5830")
	plank.position = Vector2(-width * 0.5, -8)
	plank.size = Vector2(width, 16)
	body.add_child(plank)

	var top_trim := ColorRect.new()
	top_trim.color = Color("#d8a46c")
	top_trim.position = Vector2(-width * 0.5 + 3, -8)
	top_trim.size = Vector2(width - 6, 4)
	body.add_child(top_trim)

	add_child(body)
