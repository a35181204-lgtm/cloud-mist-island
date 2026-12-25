class_name CommonerProjectile
extends Area2D
## 普通人專屬投射物：丟石頭（拋物線石子）＆ 吐口水（童話水珠，命中附帶減速降防！）

enum Kind { STONE, SPIT }

var kind: Kind = Kind.STONE
var velocity: Vector2 = Vector2.ZERO
var damage: int = 10
var life: float = 1.6

func setup(p_kind: Kind, start_pos: Vector2, facing: float, base_atk: int) -> void:
	kind = p_kind
	global_position = start_pos
	if kind == Kind.STONE:
		velocity = Vector2(facing * 520.0, -240.0)
		damage = int(round(base_atk * 0.95))
		life = 1.5
	else:
		velocity = Vector2(facing * 430.0, -70.0)
		damage = max(3, int(round(base_atk * 0.45)))
		life = 0.85

func _ready() -> void:
	var shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 12.0 if kind == Kind.STONE else 10.0
	shape.shape = circle
	add_child(shape)
	area_entered.connect(_on_area_entered)
	body_entered.connect(_on_body_entered)

func _physics_process(delta: float) -> void:
	life -= delta
	if life <= 0.0:
		queue_free()
		return
	var grav := 760.0 if kind == Kind.STONE else 240.0
	velocity.y += grav * delta
	global_position += velocity * delta
	rotation += (12.0 if kind == Kind.STONE else 0.0) * delta
	queue_redraw()

func _draw() -> void:
	if kind == Kind.STONE:
		# 鮮明線條卡通小石子
		draw_circle(Vector2.ZERO, 9.0, Color("#4a3a35"))
		draw_circle(Vector2(-1, -1), 7.0, Color("#9aa0a6"))
		draw_circle(Vector2(-3, -3), 2.5, Color("#d8dde0"))
	else:
		# 可愛亮藍水珠（吐口水！）
		draw_circle(Vector2.ZERO, 9.0, Color("#1f6f9f"))
		draw_circle(Vector2(0, 0), 7.0, Color("#74d7ff"))
		draw_circle(Vector2(-2.5, -2.5), 2.5, Color("#ffffff"))

func _on_area_entered(area: Area2D) -> void:
	if area.get_parent() and area.get_parent().has_method("take_hit"):
		var target := area.get_parent()
		var dir := signf(velocity.x) if velocity.x != 0.0 else 1.0
		var label := "🪨 丟石頭" if kind == Kind.STONE else "💧 呸！減速降防"
		target.take_hit(damage, dir, kind == Kind.SPIT, label)
		queue_free()

func _on_body_entered(body: Node2D) -> void:
	if body is StaticBody2D:
		queue_free()
