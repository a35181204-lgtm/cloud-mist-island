class_name PaperDoll
extends Node2D
## 正統老楓之谷式：6 個身體關節（Pivot）＋ 11 個完全獨立裝備圖層！
## 換任何裝備都只要把對應 Slot 的 Sprite2D 換成一張透明 PNG，就會自動跟著跑跳揮砍。

const CHAR_PATH := "res://assets/character/"

# 6 個會動的身體關節
var torso_pivot: Node2D
var head_pivot: Node2D
var arm_back_pivot: Node2D
var arm_front_pivot: Node2D
var leg_back_pivot: Node2D
var leg_front_pivot: Node2D

# 所有素體節點（換皮膚色時統一改 modulate）
var base_sprites: Array[Sprite2D] = []

# 獨立圖層對照表（方便即時開關與換裝）
var layer_nodes: Dictionary = {}
var layer_enabled: Dictionary = {
	"base": true,
	"face": true,
	"hair": true,
	"helmet": true,
	"top": true,
	"pants": true,
	"shoes": true,
	"gloves": true,
	"cape": true,
	"shield": true,
	"weapon": true,
}

# 動作狀態參數
var anim_time: float = 0.0
var is_moving: bool = false
var is_grounded: bool = true
var vertical_vel: float = 0.0
var attack_progress: float = 0.0 # > 0 代表揮擊中 (0..1)
var throw_progress: float = 0.0  # > 0 代表丟石頭中
var spit_progress: float = 0.0   # > 0 代表吐口水中
var dash_active: bool = false

# 獨立臉部自動眨眼計時器
var blink_timer: float = 2.8
var is_blinking: bool = false
var face_override: String = "" # 空字串表示使用 GameState.equipped["face"]

var _tex_cache: Dictionary = {}

func _ready() -> void:
	scale = Vector2(0.46, 0.46) # 讓高解析 360px 原畫零件縮放成超精緻 1280x720 遊戲大小！
	_build_modular_rig()
	_connect_state()
	refresh_all_slots()

func _load_tex(rel_path: String) -> Texture2D:
	if rel_path.is_empty():
		return null
	if _tex_cache.has(rel_path):
		return _tex_cache[rel_path]
	var full_path := CHAR_PATH + rel_path
	if ResourceLoader.exists(full_path):
		var tex: Texture2D = load(full_path)
		_tex_cache[rel_path] = tex
		return tex
	return null

func _make_sprite(node_name: String, tex_rel: String, pos: Vector2, z: int, flip_h: bool = false) -> Sprite2D:
	var sp := Sprite2D.new()
	sp.name = node_name
	sp.texture = _load_tex(tex_rel)
	sp.position = pos
	sp.z_index = z
	sp.flip_h = flip_h
	return sp

func _build_modular_rig() -> void:
	# 1. 披風（最底層）
	var cape_sp := _make_sprite("CapeSlot", "cape/cloud.png", Vector2(-28, -86), 0)
	add_child(cape_sp)
	layer_nodes["cape"] = [cape_sp]

	# 2. 左手關節（遠端手：素體左手 ＋ 盾牌）
	arm_back_pivot = Node2D.new()
	arm_back_pivot.name = "BackArmPivot"
	arm_back_pivot.position = Vector2(-24, -124)
	add_child(arm_back_pivot)

	var arm_back_base := _make_sprite("ArmBackBase", "base/arm.png", Vector2(-12, 22), 1)
	arm_back_pivot.add_child(arm_back_base)
	base_sprites.append(arm_back_base)

	var shield_sp := _make_sprite("ShieldSlot", "shield/pineapple_shield.png", Vector2(-24, 34), 2)
	arm_back_pivot.add_child(shield_sp)
	layer_nodes["shield"] = [shield_sp]

	# 3. 左腳關節（素體左腳 ＋ 左鞋）
	leg_back_pivot = Node2D.new()
	leg_back_pivot.name = "BackLegPivot"
	leg_back_pivot.position = Vector2(-14, -78)
	add_child(leg_back_pivot)

	var leg_back_base := _make_sprite("LegBackBase", "base/leg.png", Vector2(0, 26), 3)
	leg_back_pivot.add_child(leg_back_base)
	base_sprites.append(leg_back_base)

	var shoe_back_sp := _make_sprite("ShoeBackSlot", "shoes/boots.png", Vector2(4, 52), 4)
	leg_back_pivot.add_child(shoe_back_sp)

	# 4. 右腳關節（素體右腳 ＋ 右鞋）
	leg_front_pivot = Node2D.new()
	leg_front_pivot.name = "FrontLegPivot"
	leg_front_pivot.position = Vector2(14, -76)
	add_child(leg_front_pivot)

	var leg_front_base := _make_sprite("LegFrontBase", "base/leg.png", Vector2(0, 26), 5)
	leg_front_pivot.add_child(leg_front_base)
	base_sprites.append(leg_front_base)

	var shoe_front_sp := _make_sprite("ShoeFrontSlot", "shoes/boots.png", Vector2(4, 52), 6)
	leg_front_pivot.add_child(shoe_front_sp)
	layer_nodes["shoes"] = [shoe_back_sp, shoe_front_sp]

	# 5. 軀幹關節（素體身 ＋ 褲子 ＋ 衣服 ＋ 頭部關節）
	torso_pivot = Node2D.new()
	torso_pivot.name = "TorsoPivot"
	torso_pivot.position = Vector2(0, -104)
	add_child(torso_pivot)

	var body_base := _make_sprite("BodyBase", "base/body.png", Vector2(0, 0), 7)
	torso_pivot.add_child(body_base)
	base_sprites.append(body_base)

	var pants_sp := _make_sprite("PantsSlot", "pants/shorts.png", Vector2(0, 26), 8)
	torso_pivot.add_child(pants_sp)
	layer_nodes["pants"] = [pants_sp]

	var top_sp := _make_sprite("TopSlot", "top/tshirt.png", Vector2(-1, 2), 10)
	torso_pivot.add_child(top_sp)
	layer_nodes["top"] = [top_sp]

	# 5b. 頭部關節（掛在軀幹上：無五官素體頭 ＋ 獨立臉 ＋ 獨立髮型 ＋ 獨立頭盔草帽）
	head_pivot = Node2D.new()
	head_pivot.name = "HeadPivot"
	head_pivot.position = Vector2(0, -44)
	torso_pivot.add_child(head_pivot)

	var head_base := _make_sprite("HeadBase", "base/head.png", Vector2(0, -40), 12)
	head_pivot.add_child(head_base)
	base_sprites.append(head_base)

	var face_sp := _make_sprite("FaceSlot", "face/normal.png", Vector2(4, -24), 13)
	head_pivot.add_child(face_sp)
	layer_nodes["face"] = [face_sp]

	var hair_sp := _make_sprite("HairSlot", "hair/chestnut.png", Vector2(-3, -48), 14)
	head_pivot.add_child(hair_sp)
	layer_nodes["hair"] = [hair_sp]

	var helmet_sp := _make_sprite("HelmetSlot", "helmet/straw_hat.png", Vector2(-2, -102), 15)
	head_pivot.add_child(helmet_sp)
	layer_nodes["helmet"] = [helmet_sp]

	# 6. 右手關節（持武手：素體右手 ＋ 手套 ＋ 獨立武器）
	arm_front_pivot = Node2D.new()
	arm_front_pivot.name = "FrontArmPivot"
	arm_front_pivot.position = Vector2(22, -120)
	add_child(arm_front_pivot)

	var arm_front_base := _make_sprite("ArmFrontBase", "base/arm.png", Vector2(14, 22), 9, true)
	arm_front_pivot.add_child(arm_front_base)
	base_sprites.append(arm_front_base)

	var glove_sp := _make_sprite("GloveSlot", "gloves/leather.png", Vector2(22, 42), 11)
	arm_front_pivot.add_child(glove_sp)
	layer_nodes["gloves"] = [glove_sp]

	var weapon_sp := _make_sprite("WeaponSlot", "weapon/folded_newspaper.png", Vector2(62, -4), 16)
	arm_front_pivot.add_child(weapon_sp)
	layer_nodes["weapon"] = [weapon_sp]

	layer_nodes["base"] = base_sprites

func _connect_state() -> void:
	GameState.equipment_changed.connect(_on_equipment_changed)
	GameState.skin_color_changed.connect(_on_skin_color_changed)

func _on_equipment_changed(slot: String, item_id: String) -> void:
	apply_slot(slot, item_id)

func _on_skin_color_changed(color: Color) -> void:
	for sp in base_sprites:
		sp.modulate = color

func refresh_all_slots() -> void:
	_on_skin_color_changed(GameState.skin_color)
	for slot in GameState.equipped.keys():
		apply_slot(slot, GameState.equipped[slot])
	for lname in layer_enabled.keys():
		set_layer_visible(lname, layer_enabled[lname])

func set_layer_visible(layer_name: String, visible_flag: bool) -> void:
	layer_enabled[layer_name] = visible_flag
	if not layer_nodes.has(layer_name):
		return
	var nodes: Array = layer_nodes[layer_name]
	for n in nodes:
		if n is Sprite2D:
			var has_item := true
			if layer_name != "base":
				has_item = not String(GameState.equipped.get(layer_name, "")).is_empty()
			n.visible = visible_flag and has_item

func apply_slot(slot: String, item_id: String) -> void:
	if not layer_nodes.has(slot):
		return
	var nodes: Array = layer_nodes[slot]
	if item_id.is_empty():
		for n in nodes:
			if n is Sprite2D:
				n.visible = false
		return

	var tex_path := ""
	match slot:
		"face": tex_path = "face/%s.png" % item_id
		"hair": tex_path = "hair/%s.png" % item_id
		"helmet": tex_path = "helmet/%s.png" % item_id
		"top": tex_path = "top/%s.png" % item_id
		"pants": tex_path = "pants/%s.png" % item_id
		"shoes": tex_path = "shoes/%s.png" % item_id
		"gloves": tex_path = "gloves/%s.png" % item_id
		"cape": tex_path = "cape/%s.png" % item_id
		"shield": tex_path = "shield/%s.png" % item_id
		"weapon": tex_path = "weapon/%s.png" % item_id

	var tex := _load_tex(tex_path)
	for n in nodes:
		if n is Sprite2D:
			n.texture = tex
			n.visible = layer_enabled.get(slot, true) and tex != null
			# 微調不同鞋款與衣服的精準位置
			if slot == "shoes":
				n.position = Vector2(6, 56) if item_id == "slippers" else Vector2(4, 52)
			elif slot == "top":
				n.position = Vector2(0, 4) if item_id == "adventurer" else Vector2(-1, 2)
			elif slot == "hair":
				n.position = Vector2(-2, -46) if item_id == "twintail" else Vector2(-3, -48)

func trigger_attack() -> void:
	attack_progress = 1.0

func trigger_throw() -> void:
	throw_progress = 1.0

func trigger_spit() -> void:
	spit_progress = 1.0

func _process(delta: float) -> void:
	anim_time += delta * (1.35 if dash_active else 1.0)
	_update_face_expression(delta)
	_update_pivot_animation(delta)

func _update_face_expression(delta: float) -> void:
	if spit_progress > 0.0:
		if face_override != "spit":
			face_override = "spit"
			apply_slot("face", "spit")
		return

	if not face_override.is_empty():
		face_override = ""
		apply_slot("face", GameState.equipped.get("face", "normal"))

	# 只有在普通表情時自動眨眼
	if GameState.equipped.get("face", "normal") == "normal":
		blink_timer -= delta
		if blink_timer <= 0.0:
			is_blinking = not is_blinking
			if is_blinking:
				blink_timer = 0.13
				apply_slot("face", "blink")
			else:
				blink_timer = randf_range(2.6, 4.4)
				apply_slot("face", "normal")

func _update_pivot_animation(delta: float) -> void:
	# 1. 基礎呼吸與跑步節奏
	var breath := sin(anim_time * 3.4) * 3.0
	var run_phase := anim_time * 13.5

	if is_grounded:
		if is_moving:
			var stride := sin(run_phase)
			var hop := absf(cos(run_phase)) * 7.0
			torso_pivot.position = Vector2(0, -104 - hop)
			torso_pivot.rotation = 0.06
			head_pivot.rotation = -0.04 + sin(run_phase * 2.0) * 0.03
			leg_front_pivot.rotation = stride * 0.58
			leg_back_pivot.rotation = -stride * 0.58
			arm_back_pivot.rotation = stride * 0.48
			arm_front_pivot.rotation = -stride * 0.42
		else:
			torso_pivot.position = Vector2(0, -104 + breath)
			torso_pivot.rotation = 0.0
			head_pivot.rotation = sin(anim_time * 1.8) * 0.025
			leg_front_pivot.rotation = lerpf(leg_front_pivot.rotation, 0.0, delta * 14.0)
			leg_back_pivot.rotation = lerpf(leg_back_pivot.rotation, 0.0, delta * 14.0)
			arm_back_pivot.rotation = sin(anim_time * 3.4) * 0.06
			arm_front_pivot.rotation = -sin(anim_time * 3.4) * 0.06
	else:
		# 跳躍與落下姿勢
		var jump_tilt := clampf(vertical_vel * 0.0004, -0.22, 0.22)
		torso_pivot.position = Vector2(0, -108)
		torso_pivot.rotation = jump_tilt * 0.4
		leg_front_pivot.rotation = -0.35 if vertical_vel < 0.0 else 0.25
		leg_back_pivot.rotation = 0.35 if vertical_vel < 0.0 else -0.22
		arm_back_pivot.rotation = -0.45
		arm_front_pivot.rotation = -0.35

	# 披風隨移動輕擺
	var cape_sp: Sprite2D = layer_nodes["cape"][0]
	cape_sp.rotation = sin(anim_time * (12.0 if is_moving else 3.2)) * (0.14 if is_moving else 0.04) + (0.18 if is_moving else 0.0)

	# 2. 揮擊動作覆蓋（摺疊報紙／路邊樹枝 120° 俐落揮砍！）
	if attack_progress > 0.0:
		attack_progress = maxf(0.0, attack_progress - delta * 4.8)
		var t := 1.0 - attack_progress
		if t < 0.25:
			arm_front_pivot.rotation = lerpf(0.0, -1.35, t / 0.25)
		else:
			arm_front_pivot.rotation = lerpf(-1.35, 0.95, (t - 0.25) / 0.75)
		torso_pivot.rotation += 0.12 * sin(t * PI)

	# 3. 丟石頭動作覆蓋
	if throw_progress > 0.0:
		throw_progress = maxf(0.0, throw_progress - delta * 4.2)
		var t := 1.0 - throw_progress
		arm_front_pivot.rotation = lerpf(-1.6, 0.45, t)

	# 4. 吐口水動作覆蓋（頭先微仰再往前傾「呸！」）
	if spit_progress > 0.0:
		spit_progress = maxf(0.0, spit_progress - delta * 2.6)
		var t := 1.0 - spit_progress
		if t < 0.3:
			head_pivot.rotation = lerpf(0.0, -0.25, t / 0.3)
		else:
			head_pivot.rotation = lerpf(-0.25, 0.22, (t - 0.3) / 0.7)
