extends Node
## 《雲霧島之歌》全域角色與裝備狀態（Autoload 單例）

signal equipment_changed(slot: String, item_id: String)
signal skin_color_changed(color: Color)
signal stats_changed

var player_name: String = "雲霧普通人"
var origin: String = "taichung" # taipei (水抗15%), taichung (毒抗15%), kaohsiung (火抗15%)
var job_name: String = "普通人"
var level: int = 1
var exp: int = 0
var ap: int = 5

# 經典四維屬性（Lv.10 轉職時會免費重置一次）
var stat_str: int = 5
var stat_dex: int = 5
var stat_int: int = 5
var stat_luk: int = 5

var skin_color: Color = Color(1.0, 1.0, 1.0, 1.0) # 基準原色；可透過 modulate 微調深淺膚色

# 11 個獨立裝備與外觀槽位（空字串 "" 代表不穿戴）
var equipped: Dictionary = {
	"face": "normal",
	"hair": "chestnut",
	"helmet": "straw_hat",
	"top": "tshirt",
	"pants": "shorts",
	"shoes": "boots",
	"gloves": "leather",
	"cape": "cloud",
	"shield": "pineapple_shield",
	"weapon": "folded_newspaper", # folded_newspaper (棍) | roadside_branch (劍)
}

const ORIGIN_INFO: Dictionary = {
	"taichung": {"name": "台中・翡翠盆地", "passive": "毒抗性 +15%"},
	"taipei": {"name": "台北・雨霧星都", "passive": "水抗性 +15%"},
	"kaohsiung": {"name": "高雄・烈陽港都", "passive": "火抗性 +15%"},
}

const WEAPON_STATS: Dictionary = {
	"folded_newspaper": {
		"name": "摺疊報紙（棍）",
		"atk": 14,
		"range": 108.0,
		"cooldown": 0.38,
		"knockback": 220.0,
		"particle_color": Color(0.96, 0.95, 0.90),
	},
	"roadside_branch": {
		"name": "路邊樹枝（劍）",
		"atk": 12,
		"range": 92.0,
		"cooldown": 0.25,
		"knockback": 120.0,
		"particle_color": Color(0.45, 0.85, 0.35),
	},
}

func set_equip(slot: String, item_id: String) -> void:
	equipped[slot] = item_id
	equipment_changed.emit(slot, item_id)

func set_skin(color: Color) -> void:
	skin_color = color
	skin_color_changed.emit(color)

func get_current_weapon_data() -> Dictionary:
	var wid: String = equipped.get("weapon", "folded_newspaper")
	if WEAPON_STATS.has(wid):
		return WEAPON_STATS[wid]
	return WEAPON_STATS["folded_newspaper"]

func add_stat(stat_key: String) -> void:
	if ap <= 0:
		return
	match stat_key:
		"str": stat_str += 1
		"dex": stat_dex += 1
		"int": stat_int += 1
		"luk": stat_luk += 1
		_: return
	ap -= 1
	stats_changed.emit()

func get_attack_power() -> int:
	var w: Dictionary = get_current_weapon_data()
	return int(w["atk"]) + stat_str * 2
