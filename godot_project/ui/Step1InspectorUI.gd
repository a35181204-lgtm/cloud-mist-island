extends CanvasLayer
## 第 1 步專用：紙娃娃分層開關 ＋ 即時換裝試穿 ＋ 三層背景檢驗面板（按 Tab 收合／展開）

var player_ref: Player
var far_bg_ref: Node2D
var mid_bg_ref: Node2D
var near_bg_ref: Node2D

var panel: PanelContainer
var is_open: bool = true

func setup(p_player: Player, p_far: Node2D, p_mid: Node2D, p_near: Node2D) -> void:
	player_ref = p_player
	far_bg_ref = p_far
	mid_bg_ref = p_mid
	near_bg_ref = p_near
	_build_ui()

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and event.keycode == KEY_TAB:
		is_open = not is_open
		if panel:
			panel.visible = is_open

func _build_ui() -> void:
	# 左上角溫馨羊皮紙風格「分層檢驗面板」
	panel = PanelContainer.new()
	panel.position = Vector2(14, 14)
	panel.custom_minimum_size = Vector2(315, 0)

	var style := StyleBoxFlat.new()
	style.bg_color = Color(1.0, 0.98, 0.93, 0.92)
	style.border_color = Color("#7c4d2b")
	style.set_border_width_all(3)
	style.set_corner_radius_all(12)
	style.set_content_margin_all(12)
	panel.add_theme_stylebox_override("panel", style)
	add_child(panel)

	var vbox := VBoxContainer.new()
	vbox.add_theme_constant_override("separation", 6)
	panel.add_child(vbox)

	var title := Label.new()
	title.text = "☁️ 雲霧島之歌｜Step 1 分層檢驗面板 [Tab]"
	title.add_theme_font_size_override("font_size", 14)
	title.add_theme_color_override("font_color", Color("#5c3518"))
	vbox.add_child(title)

	# 1. 角色 11 層開關（親眼看一層一層堆疊！）
	vbox.add_child(_section_label("① 角色獨立圖層開關（點選逐層疊加）："))
	var grid := GridContainer.new()
	grid.columns = 3
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 2)
	vbox.add_child(grid)

	var layer_items := [
		["base", "素體"], ["face", "臉部"], ["hair", "髮型"],
		["top", "衣服"], ["pants", "褲子"], ["shoes", "鞋子"],
		["gloves", "手套"], ["helmet", "頭盔"], ["shield", "盾牌"],
		["cape", "披風"], ["weapon", "武器"],
	]
	for item in layer_items:
		var cb := CheckBox.new()
		cb.text = item[1]
		cb.button_pressed = true
		cb.add_theme_color_override("font_color", Color("#382722"))
		cb.add_theme_font_size_override("font_size", 12)
		var lname: String = item[0]
		cb.toggled.connect(func(on: bool) -> void:
			player_ref.paper_doll.set_layer_visible(lname, on)
		)
		grid.add_child(cb)

	# 2. 即時換裝與換膚色
	vbox.add_child(_section_label("② 換膚色與即時換裝（每件皆為獨立 PNG）："))
	vbox.add_child(_button_row("膚色：", [
		["白皙", func(): GameState.set_skin(Color(1.03, 1.01, 1.0))],
		["自然", func(): GameState.set_skin(Color(1.0, 1.0, 1.0))],
		["小麥", func(): GameState.set_skin(Color(0.90, 0.78, 0.68))],
	]))
	vbox.add_child(_button_row("武器：", [
		["🗞️ 摺疊報紙", func(): GameState.set_equip("weapon", "folded_newspaper")],
		["🌿 路邊樹枝", func(): GameState.set_equip("weapon", "roadside_branch")],
	]))
	vbox.add_child(_button_row("衣服：", [
		["普通白T", func(): GameState.set_equip("top", "tshirt")],
		["冒險紅背心", func(): GameState.set_equip("top", "adventurer")],
	]))
	vbox.add_child(_button_row("鞋子：", [
		["冒險靴", func(): GameState.set_equip("shoes", "boots")],
		["🩴 藍白拖", func(): GameState.set_equip("shoes", "slippers")],
	]))
	vbox.add_child(_button_row("髮型：", [
		["栗子短髮", func(): GameState.set_equip("hair", "chestnut")],
		["藍雙馬尾", func(): GameState.set_equip("hair", "twintail")],
	]))
	vbox.add_child(_button_row("表情：", [
		["普通", func(): GameState.set_equip("face", "normal")],
		["眨眼", func(): GameState.set_equip("face", "blink")],
		["吐口水臉", func(): GameState.set_equip("face", "spit")],
	]))

	# 3. 背景遠／中／近三層獨立開關
	vbox.add_child(_section_label("③ 背景遠／中／近三層視差開關："))
	var bg_row := HBoxContainer.new()
	vbox.add_child(bg_row)
	var bg_specs := [
		["遠景天空", far_bg_ref],
		["中景湖心亭", mid_bg_ref],
		["近景道路", near_bg_ref],
	]
	for spec in bg_specs:
		var cb := CheckBox.new()
		cb.text = spec[0]
		cb.button_pressed = true
		cb.add_theme_color_override("font_color", Color("#382722"))
		cb.add_theme_font_size_override("font_size", 12)
		var target_node: Node2D = spec[1]
		cb.toggled.connect(func(on: bool) -> void:
			if target_node:
				target_node.visible = on
		)
		bg_row.add_child(cb)

	# 底部快捷操作提示列
	var hint_panel := PanelContainer.new()
	hint_panel.anchor_left = 0.5
	hint_panel.anchor_right = 0.5
	hint_panel.anchor_top = 1.0
	hint_panel.anchor_bottom = 1.0
	hint_panel.offset_left = -390
	hint_panel.offset_right = 390
	hint_panel.offset_top = -46
	hint_panel.offset_bottom = -10

	var hstyle := StyleBoxFlat.new()
	hstyle.bg_color = Color(0.14, 0.11, 0.22, 0.85)
	hstyle.border_color = Color("#e0a96d")
	hstyle.set_border_width_all(2)
	hstyle.set_corner_radius_all(10)
	hstyle.set_content_margin_all(6)
	hint_panel.add_theme_stylebox_override("panel", hstyle)
	add_child(hint_panel)

	var hint_lbl := Label.new()
	hint_lbl.text = "移動 A/D 或 ←→ ｜ 跳躍 Space ｜ [Z] 揮武器 ｜ [X] 丟石頭 ｜ [C] 吐口水 ｜ [V] 下班衝刺 ｜ [Tab] 收合面板"
	hint_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint_lbl.add_theme_font_size_override("font_size", 13)
	hint_lbl.add_theme_color_override("font_color", Color("#fff6d6"))
	hint_panel.add_child(hint_lbl)

func _section_label(text: String) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_size_override("font_size", 12)
	l.add_theme_color_override("font_color", Color("#8b5a2b"))
	return l

func _button_row(label_text: String, actions: Array) -> HBoxContainer:
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 4)
	var lbl := Label.new()
	lbl.text = label_text
	lbl.custom_minimum_size = Vector2(44, 0)
	lbl.add_theme_font_size_override("font_size", 12)
	lbl.add_theme_color_override("font_color", Color("#382722"))
	row.add_child(lbl)
	for act in actions:
		var btn := Button.new()
		btn.text = act[0]
		btn.focus_mode = Control.FOCUS_NONE
		btn.add_theme_font_size_override("font_size", 12)
		var fn: Callable = act[1]
		btn.pressed.connect(fn)
		row.add_child(btn)
	return row
