-- 기술, 상대, 웨이브, 강화의 숫자를 한곳에 모았다. 난이도는 여기만 고치면 된다.
local Config = {}

Config.WALK_SPEED = 20
Config.MAX_HEALTH = 120
Config.WATER_LINE = 1.3 -- 몸 가운데가 이보다 낮으면 물에 빠진 것

-- 싸움터 범위: 부두 위. 세 면이 물이라 밀어서 빠뜨릴 수 있다
function Config.clampToArena(position)
	return Vector3.new(math.clamp(position.X, -31, 31), position.Y, math.clamp(position.Z, -37, 11.5))
end

-- hits = { 맞는 시각, 피해 }  reach 닿는 거리  dot 앞쪽 폭(-1 이면 온 둘레)  up 띄우는 힘  lock 다음 동작까지의 시간
Config.Moves = {
	Jab = { clip = "Jab", hits = { { 0.1, 6 } }, reach = 7.5, dot = 0.15, stun = 0.5, push = 9, lock = 0.2, lunge = { 0.02, 0.1 } },
	Cross = { clip = "Cross", hits = { { 0.12, 7 } }, reach = 7.8, dot = 0.15, stun = 0.5, push = 9, lock = 0.23, lunge = { 0.02, 0.12 } },
	Hook = { clip = "Hook", hits = { { 0.15, 9 } }, reach = 7.8, dot = 0, stun = 0.55, push = 11, lock = 0.28, lunge = { 0.03, 0.13 }, slash = { 6, 60, -70 } },
	Kick = { clip = "Kick", hits = { { 0.18, 11 } }, reach = 8.6, dot = -0.1, stun = 0.6, push = 15, lock = 0.38, lunge = { 0.04, 0.15 }, slash = { 7.5, -80, 90 } },
	Spin = { clip = "Spin", hits = { { 0.29, 18 } }, reach = 9.2, dot = -0.2, stun = 0.9, push = 66, up = 24, heavy = true, lock = 0.62, lunge = { 0.1, 0.18 }, slash = { 8, 110, -120 } },

	Dash = { clip = "Dash", key = "Q", label = "돌진 펀치", cooldown = 4, hits = { { 0.16, 18 }, { 0.24, 18 }, { 0.32, 18 }, { 0.42, 18 } }, once = true, reach = 7.5, dot = 0, stun = 0.7, push = 46, up = 20, heavy = true, lock = 0.5, dash = { 0.13, 0.32, 74 }, tip = "멀리 있는 상대에게 파고들어 한 방" },
	Upper = { clip = "Upper", key = "E", label = "승천 어퍼", cooldown = 6, hits = { { 0.19, 16 } }, reach = 8, dot = -0.1, stun = 1, push = 6, up = 58, heavy = true, lock = 0.55, lunge = { 0.08, 0.14 }, safe = 0.45, tip = "하늘로 띄운 뒤 클릭으로 계속 때리기" },
	Tornado = { clip = "Tornado", key = "R", label = "회오리차기", cooldown = 8, hits = { { 0.22, 8 }, { 0.38, 8 }, { 0.54, 8 }, { 0.72, 13 } }, reach = 10, dot = -1, stun = 0.5, push = 10, last = { push = 58, up = 24, heavy = true }, lock = 0.86, move = 15, slash = { 8.5, 0, 350 }, tip = "움직이면서 둘레를 전부 걷어차기" },
	Rush = { clip = "Rush", key = "Z", label = "백열 주먹", cooldown = 9, hits = {}, reach = 8.4, dot = 0.1, stun = 0.5, push = 5, last = { push = 60, up = 22, heavy = true }, lock = 1.2, lunge = { 0.03, 0.12 }, tip = "한 상대에게 주먹 열 번 몰아치기" },
	Grab = { clip = "Grab", key = "X", label = "회전 던지기", cooldown = 7, hits = {}, reach = 8, dot = 0, damage = 22, throw = 92, lock = 0.8, lunge = { 0, 0.1 }, tip = "잡아서 휙! 물로 던지면 바로 KO" },
	Palm = { clip = "Palm", key = "C", label = "장풍", cooldown = 6, hits = {}, reach = 60, dot = 0.5, damage = 22, speed = 96, radius = 4.6, push = 48, up = 16, heavy = true, stun = 0.8, lock = 0.55, tip = "앞으로 쭉 뻗는 기운, 여러 명을 꿰뚫어요" },
	Blink = { clip = "Blink", key = "V", label = "그림자 걸음", cooldown = 7, hits = { { 0.3, 26 } }, reach = 10, dot = -1, stun = 0.9, push = 42, up = 26, heavy = true, lock = 0.6, safe = 0.5, leap = 30, slash = { 8, -110, 120 }, tip = "사라졌다가 상대 등 뒤에서 나타나 날아차기" },
	Quake = { clip = "Quake", key = "B", label = "지진 밟기", cooldown = 9, hits = {}, reach = 42, dot = 0.5, damage = 24, speed = 88, radius = 5, wait = 0.27, push = 16, up = 46, heavy = true, stun = 1, lock = 0.68, tip = "발을 쾅! 돌기둥이 앞으로 줄줄이 솟아요" },

	-- 특별 스킬: 오래 기다리는 대신 판을 뒤집는다
	Twister = { clip = "Cast", key = "1", label = "용오름", cooldown = 18, special = true, hits = {}, reach = 44, dot = 0, radius = 21, damage = 5, finish = 28, time = 1.9, push = 66, up = 40, heavy = true, stun = 1, lock = 0.85, safe = 1.1, tip = "물기둥이 주변 상대를 빨아들여 하늘로 날려요" },
	Thunder = { clip = "Thunder", key = "2", label = "천둥 심판", cooldown = 18, special = true, hits = {}, reach = 52, dot = 0, count = 8, damage = 24, push = 10, up = 30, heavy = true, stun = 1.2, lock = 1.15, safe = 1.4, tip = "번개 여덟 줄기가 상대 머리 위로 떨어져요" },
	Clones = { clip = "Seal", key = "3", label = "분신 난무", cooldown = 20, special = true, hits = {}, reach = 44, dot = 0, count = 10, damage = 5, finish = 40, push = 70, up = 30, heavy = true, stun = 1.2, lock = 1.75, safe = 2, tip = "분신 여섯이 사방에서 덮쳐 몰아쳐요" },
	Awaken = { clip = "Roar", key = "4", label = "각성", cooldown = 32, special = true, hits = {}, reach = 13, dot = 0, time = 10, lock = 0.85, safe = 1.1, tip = "10초 동안 더 세고 빨라져요" },

	Ult = { clip = "UltCharge", key = "G", label = "우주 종말권", cooldown = 0, hits = {}, damage = 170, reach = 90, dot = -1, stun = 1.5, push = 80, up = 60, heavy = true, lock = 7.3, safe = 8.2, tip = "게이지가 가득 차면 블랙홀을 움켜쥐고 내리꽂는 최후의 한 방" },

	Bash = { clip = "Bash", hits = { { 0.13, 20 } }, reach = 8.8, dot = 0, stun = 0.8, push = 66, up = 16, heavy = true, lock = 0.45, lunge = { 0.02, 0.12 } },
	Counter = { clip = "Counter", hits = { { 0.14, 36 } }, reach = 10.5, dot = -0.2, stun = 1.2, push = 74, up = 30, heavy = true, lock = 0.5, safe = 0.5, lunge = { 0.02, 0.1 }, slash = { 8.5, -100, 110 } },

	Sweep = { clip = "Sweep", hits = { { 0.18, 12 } }, reach = 8.8, dot = -1, stun = 0.9, push = 14, up = 26, heavy = true, lock = 0.4, lunge = { 0.02, 0.12 }, slash = { 7, 0, 300, -2.2 } },
	Dive = { clip = "DiveLand", hits = { { 0, 18 } }, reach = 10, dot = -1, stun = 0.9, push = 30, up = 28, heavy = true, lock = 0.3 },
}
for i = 1, 10 do
	table.insert(Config.Moves.Rush.hits, { 0.08 + i * 0.075, 3 })
end
table.insert(Config.Moves.Rush.hits, { 1.07, 18 })

Config.Combo = { "Jab", "Cross", "Hook", "Kick", "Spin" }
Config.Skills = { "Dash", "Upper", "Tornado", "Rush", "Grab", "Palm", "Blink", "Quake" }
Config.Specials = { "Twister", "Thunder", "Clones", "Awaken" }
Config.AWAKE = { damage = 1.35, speed = 1.28 }
-- 필살기 장면의 시각(초). 서버와 클라이언트가 같이 쓴다
Config.CINEMA = { rise = 1.6, hit = 5.2, finish = 7.3 }
Config.DODGE = { time = 0.42, speed = 44, safe = 0.36, cooldown = 0.65 }
Config.PARRY_WINDOW = 0.24

---------------------------------------------------------------- 상대

-- red 는 막을 수 없는 공격(빨간 느낌표), 나머지는 막거나 받아칠 수 있다(노란 느낌표)
Config.Attacks = {
	swing = { clip = "Swing", wind = 0.6, min = 0, max = 7.5, reach = 7.6, dot = 0.25, damage = 9, push = 26, lunge = 20 },
	quick = { clip = "SwingB", wind = 0.36, min = 0, max = 8, reach = 7.4, dot = 0.2, damage = 6, push = 14, lunge = 26, next = "quick2" },
	quick2 = { clip = "Kick", wind = 0.3, min = 0, max = 10, reach = 8, dot = 0.1, damage = 8, push = 26, lunge = 26 },
	leap = { clip = "Leap", wind = 0.55, min = 9, max = 26, radius = 5.5, flight = 0.36, damage = 13, push = 40, red = true },
	toss = { clip = "Toss", wind = 0.55, min = 11, max = 48, radius = 7, flight = 1, damage = 14, push = 40, red = true },
	hammer = { clip = "Hammer", wind = 0.95, min = 0, max = 10, radius = 9, ahead = 4.5, damage = 20, push = 52, red = true },
	tackle = { clip = "Tackle", wind = 0.8, min = 10, max = 40, length = 34, width = 7, speed = 62, damage = 17, push = 56, red = true },
	bossSwing = { clip = "Swing", wind = 0.5, min = 0, max = 10, reach = 11, dot = 0, damage = 11, push = 24, lunge = 30, next = "bossSwing2" },
	bossSwing2 = { clip = "SwingB", wind = 0.32, min = 0, max = 14, reach = 11, dot = 0, damage = 11, push = 24, lunge = 34, next = "bossKick" },
	bossKick = { clip = "Spin", wind = 0.46, min = 0, max = 16, reach = 13, dot = -0.2, damage = 17, push = 58, lunge = 34 },
	bossHammer = { clip = "Hammer", wind = 0.85, min = 0, max = 14, radius = 12, ahead = 5, damage = 20, push = 60, red = true, shock = 30 },
	bossTackle = { clip = "Tackle", wind = 0.65, min = 12, max = 50, length = 44, width = 10, speed = 78, damage = 17, push = 62, red = true },
	bossSpin = { clip = "Sweep", wind = 0.6, min = 0, max = 13, radius = 12, spins = 3, damage = 10, push = 46, red = true },
	ghostStrike = { clip = "Upper", wind = 0.5, min = 0, max = 60, blink = true, reach = 11, dot = -0.2, damage = 18, push = 50, lunge = 26 },
	ghostFire = { clip = "Toss", wind = 0.5, min = 8, max = 60, radius = 7, flight = 0.9, count = 3, damage = 15, push = 44, red = true },
}

local FACE = 10725826963
Config.Rivals = {
	rookie = { label = "동네 싸움꾼", health = 72, speed = 13, attacks = { "swing" }, rest = { 1.3, 2.4 }, look = { Head = FACE, HatAccessory = "1046283703", HairAccessory = "26658141", Shirt = 398635081, Pants = 144076760 } },
	quick = { label = "날쌘돌이", health = 58, speed = 19, attacks = { "quick" }, rest = { 0.9, 1.7 }, dodges = 0.25, look = { Head = FACE, HatAccessory = "93723594", HairAccessory = "323476364", FaceAccessory = "51245241", Shirt = 398633584, Pants = 382537806 } },
	kicker = { label = "발차기꾼", health = 82, speed = 15, attacks = { "leap", "leap", "quick2" }, rest = { 1.2, 2.2 }, look = { Head = FACE, HatAccessory = "1033722", FaceAccessory = "8666805867", Shirt = 144076436, Pants = 129458426 } },
	bomber = { label = "폭탄꾼", health = 60, speed = 13, attacks = { "toss", "toss", "swing" }, rest = { 1.7, 2.7 }, keep = 24, look = { Head = FACE, HatAccessory = "125886373", FaceAccessory = "113326752", Shirt = 7427983453, Pants = 398634487 } },
	heavy = { label = "덩치", health = 190, speed = 10, scale = 1.35, poise = 70, attacks = { "hammer", "hammer", "tackle", "swing" }, rest = { 1.3, 2.3 }, look = { Head = FACE, HatAccessory = "22960008", FaceAccessory = "461491285", Shirt = 398634487, Pants = 382537569 } },
	captain = { label = "맞짱 대장", health = 560, speed = 13, scale = 1.7, poise = 110, boss = true, attacks = { "bossSwing", "bossSwing", "bossHammer", "bossTackle", "bossSpin" }, rest = { 1.3, 2.1 }, look = { Head = FACE, HatAccessory = "4966267485", FaceAccessory = "12796004849", Shirt = 382538295, Pants = 398633812 } },
	ghost = { label = "유령 선장", health = 880, speed = 15, scale = 1.75, poise = 140, boss = true, attacks = { "ghostStrike", "ghostStrike", "ghostFire", "bossSpin", "bossHammer", "bossSwing" }, rest = { 0.7, 1.4 }, look = { Head = 17561559261, HatAccessory = "405992151", FaceAccessory = "124305933856708", Shirt = 4047884046, Pants = 382537569 }, skin = Color3.fromRGB(120, 214, 200) },
}

Config.Waves = {
	{ title = "첫 손님", list = { "rookie", "rookie", "rookie", "rookie" } },
	{ title = "발 빠른 녀석", list = { "rookie", "quick", "rookie", "quick", "rookie", "quick" } },
	{ title = "날아차기 주의", list = { "kicker", "rookie", "quick", "kicker", "rookie", "quick", "kicker" } },
	{ title = "폭탄 조심", list = { "bomber", "rookie", "rookie", "bomber", "quick", "quick", "kicker", "bomber" } },
	{ title = "대장 등장", boss = true, list = { "captain", "rookie", "rookie" } },
	{ title = "덩치가 온다", list = { "heavy", "quick", "quick", "kicker", "quick", "rookie", "heavy" } },
	{ title = "하늘과 땅", list = { "kicker", "bomber", "kicker", "bomber", "kicker", "rookie", "rookie", "bomber", "kicker" } },
	{ title = "덩치 둘", list = { "heavy", "rookie", "heavy", "quick", "bomber", "quick", "rookie", "kicker" } },
	{ title = "모두 모여", list = { "heavy", "kicker", "bomber", "quick", "kicker", "quick", "heavy", "bomber" } },
	{ title = "안개 속 선장", boss = true, list = { "ghost", "quick", "kicker" } },
}

---------------------------------------------------------------- 웨이브 사이에 고르는 강화

Config.Upgrades = {
	power = { label = "강한 주먹", note = "모든 피해 +15%", icon = "CrossHit", color = Color3.fromRGB(242, 106, 78) },
	body = { label = "튼튼한 몸", note = "최대 체력 +30, 바로 회복", icon = "Charge", color = Color3.fromRGB(112, 206, 132) },
	flow = { label = "빠른 손", note = "기술 대기 시간 -14%", icon = "RushR", color = Color3.fromRGB(104, 206, 236) },
	drain = { label = "되찾는 힘", note = "KO 할 때마다 체력 +7", icon = "Win", color = Color3.fromRGB(214, 120, 200) },
	spirit = { label = "뜨거운 기세", note = "필살기 게이지 +35%", icon = "UltRise", color = Color3.fromRGB(255, 176, 74) },
	crit = { label = "급소 찌르기", note = "12% 확률로 피해 2배", icon = "UpperHit", color = Color3.fromRGB(255, 214, 92) },
	guard = { label = "단단한 막기", note = "막을 때 피해 없음, 받아치기 쉬워짐", icon = "Block", color = Color3.fromRGB(150, 172, 255) },
	shove = { label = "거센 밀치기", note = "밀어내는 힘 +25%", icon = "KickHit", color = Color3.fromRGB(120, 220, 190) },
}

return Config
