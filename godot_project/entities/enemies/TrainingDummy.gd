class_name TrainingDummy
extends Node2D
## 台灣斗笠訓練稻草人木樁：用來實測摺疊報紙／路邊樹枝、丟石頭與吐口水！

var sprite: Sprite2D
var status_label: Label
var wobble_angle: float = 0.0
var wobble_vel: float = 0.0
var flash_timer: float = 0.0
var slow_timer: float = 0.0
var hit_count: int = 0

const QUIPS := [
	"好痛啦！別拿報紙打我！",
	"呸什麼呸！臉都濕了！",
	"樹枝戳到癢處了啦～",
	"普通人竟然這麼能打?!",
	"拜託不要再加班了！",
]

func _ready() -> void:
	sprite = Sprite2D.new()
	sprite.texture = load("res://assets/enemies/training_straw_dummy.png")
	sprite.scale = Vector2(0.76, 0.76)
	sprite.position = Vector2(0, -64)
	add_child(sprite)

	# 受擊碰撞區
	var hurtbox := Area2D.new()
	hurtbox.name = "Hurtbox"
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(68, 118)
	shape.shape = rect
	shape.position = Vector2(0, -60)
	hurtbox.add_child(shape)
	add_child(hurtbox)

	status_label = Label.new()
	status_label.position = Vector2(-110, -162)
	status_label.custom_minimum_size = Vector2(220, 28)
	status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	status_label.add_theme_font_size_override("font_size", 14)
	status_label.add_theme_color_override("font_color", Color("#fff9db"))
	status_label.add_theme_color_override("font_outline_color", Color("#2b1e1a"))
	status_label.add_theme_constant_override("outline_size", 4)
	status_label.text = "斗笠訓練稻草人（隨便打！）"
	add_child(status_label)

func _process(delta: float) -> void:
	# 彈簧回彈晃動
	var spring_k := 180.0
	var damping := 10.0
	var acc := -spring_k * wobble_angle - damping * wobble_vel
	wobble_vel += acc * delta
	wobble_angle += wobble_vel * delta
	sprite.rotation = wobble_angle

	if flash_timer > 0.0:
		flash_timer = maxf(0.0, flash_timer - delta)
		sprite.modulate = Color(1.8, 1.8, 1.8, 1.0)
	elif slow_timer > 0.0:
		slow_timer = maxf(0.0, slow_timer - delta)
		sprite.modulate = Color(0.7, 0.88, 1.15, 1.0)
		if slow_timer <= 0.0:
			status_label.text = "斗笠訓練稻草人"
	else:
		sprite.modulate = Color.WHITE

func take_hit(raw_damage: int, dir: float, apply_spit_debuff: bool = false, skill_tag: String = "") -> void:
	hit_count += 1
	var is_crit := randf() < 0.22
	var dmg := int(round(raw_damage * (1.25 if slow_timer > 0.0 else 1.0) * (1.5 if is_crit else 1.0)))

	wobble_vel = dir * 10.5
	flash_timer = 0.09
	if apply_spit_debuff:
		slow_timer = 4.0
		status_label.text = "💧 被吐口水了！（減速＋易傷 4s）"
	else:
		status_label.text = QUIPS[hit_count % QUIPS.size()]

	_spawn_damage_number(dmg, is_crit, skill_tag)

func _spawn_damage_number(dmg: int, is_crit: bool, skill_tag: String) -> void:
	var lbl := Label.new()
	lbl.text = ("💥 %d!" % dmg) if is_crit else str(dmg)
	if not skill_tag.is_empty():
		lbl.text = "%s  %s" % [skill_tag, lbl.text]
	lbl.global_position = global_position + Vector2(randf_range(-28, 28), -125)
	lbl.add_theme_font_size_override("font_size", 28 if is_crit else 22)
	lbl.add_theme_color_override("font_color", Color("#ffd43b") if is_crit else Color("#ff8c42"))
	lbl.add_theme_color_override("font_outline_color", Color("#3b1c0a"))
	lbl.add_theme_constant_override("outline_size", 6)
	get_tree().current_scene.add_child(lbl)

	var tw := create_tween()
	tw.set_parallel(true)
	tw.tween_property(lbl, "global_position:y", lbl.global_position.y - 62.0, 0.72).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tw.tween_property(lbl, "modulate:a", 0.0, 0.72).set_delay(0.28)
	tw.chain().tween_callback(lbl.queue_free)
