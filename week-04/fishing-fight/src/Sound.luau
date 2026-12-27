-- 효과음(클라이언트). Studio 에 들어 있는 소리만 써서 따로 올릴 파일이 없다.
local SoundService = game:GetService("SoundService")

local Sound = {}
local output = Instance.new("AudioDeviceOutput")
output.Name = "BrawlOutput"
output.Parent = SoundService

-- 이름 = { { 파일, 크기, 빠르기 }, ... } 여러 소리를 겹쳐 두께를 만든다
local LAYERS = {
	swing = { { "swordlunge.wav", 0.22, 1.55 } },
	swingBig = { { "swordslash.wav", 0.3, 0.95 }, { "swordlunge.wav", 0.25, 1 } },
	light = { { "hit.wav", 0.5, 1.35 }, { "collide.wav", 0.3, 1.5 } },
	heavy = { { "collide.wav", 0.65, 0.85 }, { "hit.wav", 0.6, 0.85 }, { "bass.wav", 0.25, 1.3 } },
	block = { { "collide.wav", 0.5, 1.9 }, { "snap.mp3", 0.25, 1.4 } },
	parry = { { "unsheath.wav", 0.6, 1.5 }, { "electronicpingshort.wav", 0.35, 2 } },
	perfect = { { "electronicpingshort.wav", 0.35, 1.5 }, { "swordslash.wav", 0.35, 0.6 } },
	dodge = { { "swordlunge.wav", 0.25, 0.8 } },
	jump = { { "action_jump.mp3", 0.2, 1 } },
	splash = { { "impact_water.mp3", 0.65, 1 }, { "action_swim.mp3", 0.35, 0.9 } },
	boom = { { "impact_explosion_03.mp3", 0.45, 1.15 }, { "collide.wav", 0.6, 0.6 } },
	ultCharge = { { "Rocket shot.wav", 0.25, 0.55 } },
	ultOpen = { { "swordslash.wav", 0.5, 0.4 }, { "bass.wav", 0.7, 0.55 }, { "unsheath.wav", 0.5, 0.6 } },
	ultRise = { { "Rocket shot.wav", 0.55, 0.7 }, { "impact_explosion_03.mp3", 0.45, 1.3 }, { "swordslash.wav", 0.4, 0.55 } },
	ultHole = { { "Rocket shot.wav", 0.5, 0.28 }, { "bass.wav", 0.8, 0.35 }, { "impact_explosion_03.mp3", 0.35, 0.35 } },
	ultGrab = { { "electronicpingshort.wav", 0.5, 0.6 }, { "unsheath.wav", 0.6, 0.9 }, { "bass.wav", 0.6, 1.4 } },
	ultHit = { { "impact_explosion_03.mp3", 1, 0.55 }, { "impact_explosion_03.mp3", 0.7, 0.9 }, { "collide.wav", 1, 0.4 }, { "impact_water.mp3", 0.7, 0.5 }, { "bass.wav", 1, 0.45 } },
	ultEnd = { { "bass.wav", 0.6, 0.9 }, { "swordslash.wav", 0.35, 0.5 } },
	thunder = { { "impact_explosion_03.mp3", 0.4, 1.7 }, { "snap.mp3", 0.45, 0.6 }, { "collide.wav", 0.35, 0.7 } },
	twister = { { "action_swim.mp3", 0.6, 0.6 }, { "impact_water.mp3", 0.6, 0.6 }, { "Rocket shot.wav", 0.25, 0.4 } },
	quake = { { "collide.wav", 0.7, 0.5 }, { "impact_explosion_03.mp3", 0.35, 0.7 } },
	seal = { { "unsheath.wav", 0.5, 1.2 }, { "electronicpingshort.wav", 0.25, 0.8 } },
	awaken = { { "Rocket shot.wav", 0.4, 0.8 }, { "impact_explosion_03.mp3", 0.4, 1.2 }, { "victory.wav", 0.25, 1.5 } },
	blink = { { "swordlunge.wav", 0.35, 0.6 }, { "electronicpingshort.wav", 0.18, 2.2 } },
	cutin = { { "swordslash.wav", 0.4, 0.8 }, { "bass.wav", 0.4, 1.2 } },
	palm = { { "Rocket shot.wav", 0.35, 1.3 }, { "swordslash.wav", 0.25, 0.7 } },
	ko = { { "collide.wav", 0.7, 0.7 }, { "bass.wav", 0.45, 0.8 } },
	warn = { { "snap.mp3", 0.3, 0.75 } },
	wave = { { "bass.wav", 0.45, 1 }, { "swordslash.wav", 0.25, 0.6 } },
	clear = { { "victory.wav", 0.4, 1.1 } },
	fail = { { "bass.wav", 0.5, 0.6 } },
	click = { { "clickfast.wav", 0.35, 1 } },
	pick = { { "electronicpingshort.wav", 0.4, 1.3 }, { "clickfast.wav", 0.3, 0.8 } },
	empty = { { "clickfast.wav", 0.2, 0.6 } },
}

local COPIES = 3
local banks = {}
for name, layers in LAYERS do
	banks[name] = { turn = 0 }
	for i = 1, COPIES do
		banks[name][i] = {}
		for index, layer in layers do
			local audio = Instance.new("AudioPlayer")
			audio.Name = name
			audio.Asset = "rbxasset://sounds/" .. layer[1]
			audio.Volume = layer[2]
			local wire = Instance.new("Wire")
			wire.SourceInstance, wire.TargetInstance = audio, output
			wire.Parent = audio
			audio.Parent = output
			banks[name][i][index] = audio
		end
	end
end

function Sound.play(name, position, volume)
	local bank = banks[name]
	if not bank then
		return
	end
	volume = volume or 1
	if position then
		local distance = (workspace.CurrentCamera.CFrame.Position - position).Magnitude
		volume *= math.clamp(1.2 - distance / 120, 0, 1)
	end
	if volume <= 0.02 then
		return
	end
	bank.turn = bank.turn % COPIES + 1
	local pitch = 0.94 + math.random() * 0.12
	for index, audio in bank[bank.turn] do
		local layer = LAYERS[name][index]
		audio.Volume = layer[2] * volume
		audio.PlaybackSpeed = layer[3] * pitch
		audio.TimePosition = 0
		audio:Play()
	end
end

return Sound
