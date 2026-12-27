-- 서버: 경기장 만들기, 공격 판정, 데미지, KO 점수.
-- 데미지는 전부 여기서만 계산해서 클라이언트를 조작해도 마음대로 못 때린다.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")

local Shared = require(ReplicatedStorage:WaitForChild("FightShared"))

local remote = Instance.new("RemoteEvent")
remote.Name = "FightRemote"
remote.Parent = ReplicatedStorage

Players.RespawnTime = 3

---------------------------------------------------------------- 경기장

local arena = Instance.new("Folder")
arena.Name = "Arena"
arena.Parent = workspace

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for key, value in props do
		p[key] = value
	end
	p.Parent = arena
	return p
end

part({ Name = "Floor", Size = Vector3.new(120, 2, 120), Position = Vector3.new(0, -1, 0),
	Color = Color3.fromRGB(58, 62, 74), Material = Enum.Material.Concrete })
part({ Name = "Ring", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.2, 50, 50),
	CFrame = CFrame.new(0, 0.02, 0) * CFrame.Angles(0, 0, math.rad(90)),
	Color = Color3.fromRGB(190, 70, 60), CanCollide = false })
part({ Name = "RingInner", Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.2, 47, 47),
	CFrame = CFrame.new(0, 0.05, 0) * CFrame.Angles(0, 0, math.rad(90)),
	Color = Color3.fromRGB(226, 206, 160), CanCollide = false })

for _, side in { Vector3.new(1, 0, 0), Vector3.new(-1, 0, 0), Vector3.new(0, 0, 1), Vector3.new(0, 0, -1) } do
	local size = if side.X ~= 0 then Vector3.new(2, 14, 122) else Vector3.new(122, 14, 2)
	part({ Name = "Wall", Size = size, Position = side * 61 + Vector3.new(0, 7, 0),
		Color = Color3.fromRGB(90, 160, 220), Material = Enum.Material.ForceField, Transparency = 0.3 })
end

for i = 1, 6 do
	local angle = i / 6 * math.pi * 2
	local position = Vector3.new(math.cos(angle) * 34, 0.5, math.sin(angle) * 34)
	local spawn = Instance.new("SpawnLocation")
	spawn.Anchored = true
	spawn.Size = Vector3.new(6, 1, 6)
	spawn.CFrame = CFrame.lookAt(position, Vector3.new(0, 0.5, 0))
	spawn.Color = Color3.fromRGB(80, 90, 110)
	spawn.Neutral = true
	spawn.Duration = 2 -- 태어난 직후 2초 무적
	spawn.Parent = arena
end

Lighting.ClockTime = 15
Lighting.Brightness = 2
Lighting.OutdoorAmbient = Color3.fromRGB(140, 140, 150)

---------------------------------------------------------------- 공격 판정

local dummies = Instance.new("Folder")
dummies.Name = "FightDummies"
dummies.Parent = workspace

local states = {} -- [player] = 콤보 단계, 대기시간

local function alive(character)
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return humanoid, root
	end
	return nil
end

local function isStunned(character)
	return workspace:GetServerTimeNow() < (character:GetAttribute("StunnedUntil") or 0)
end

local function allCharacters()
	local list = dummies:GetChildren()
	for _, player in Players:GetPlayers() do
		if player.Character then
			table.insert(list, player.Character)
		end
	end
	return list
end

local function applyHit(player, attacker, attackerRoot, target, spec, direction)
	local humanoid, root = alive(target)
	if not humanoid or target:FindFirstChildOfClass("ForceField") then
		return
	end

	humanoid:TakeDamage(spec.damage)
	remote:FireAllClients("Hit", target, spec.damage, root.Position, attacker)

	if humanoid.Health <= 0 then
		local stats = player:FindFirstChild("leaderstats")
		if stats then
			stats.KO.Value += 1
		end
		return
	end

	-- 버티기 기술을 쓰는 중이면 데미지만 받고 밀리지 않는다
	if workspace:GetServerTimeNow() < (target:GetAttribute("ArmoredUntil") or 0) then
		return
	end

	target:SetAttribute("StunnedUntil", workspace:GetServerTimeNow() + Shared.STUN_TIME)
	remote:FireAllClients("Play", target, "Hit")

	local push = direction
	if spec.around then
		local away = (root.Position - attackerRoot.Position) * Vector3.new(1, 0, 1)
		if away.Magnitude > 0.1 then
			push = away.Unit
		end
	end
	local velocity = push * spec.knockback + Vector3.new(0, spec.launch or 0, 0)

	local targetPlayer = Players:GetPlayerFromCharacter(target)
	if targetPlayer then
		remote:FireClient(targetPlayer, "Knockback", velocity)
	else
		Shared.push(root, velocity, 0.15)
	end
end

-- 앞쪽(around 면 사방)에 있는 상대를 한 번씩만 때린다
local function sweep(player, attacker, spec, direction, alreadyHit)
	local _, attackerRoot = alive(attacker)
	if not attackerRoot then
		return
	end
	for _, target in allCharacters() do
		local humanoid, root = alive(target)
		if target ~= attacker and humanoid and not alreadyHit[target] then
			local offset = root.Position - attackerRoot.Position
			local flat = offset * Vector3.new(1, 0, 1)
			local inFront = spec.around or flat.Magnitude < 2.5 or flat.Unit:Dot(direction) > 0.4
			if flat.Magnitude <= spec.range and math.abs(offset.Y) < 7 and inFront then
				alreadyHit[target] = true
				applyHit(player, attacker, attackerRoot, target, spec, direction)
			end
		end
	end
end

local function perform(player, spec, direction, skillName)
	local state = states[player]
	local character = player.Character
	local stunMark = character:GetAttribute("StunnedUntil")
	state.busyUntil = os.clock() + spec.duration - 0.05

	if spec.armor then
		character:SetAttribute("ArmoredUntil", workspace:GetServerTimeNow() + spec.duration)
	end

	remote:FireAllClients("Play", character, spec.pose)
	remote:FireClient(player, "Started", spec.duration, skillName, direction)

	task.delay(spec.hitAt, function()
		if not alive(character) then
			return
		end
		-- 준비 동작 중에 맞으면 공격이 끊긴다
		if not spec.armor and character:GetAttribute("StunnedUntil") ~= stunMark then
			return
		end

		if spec.around then
			local _, root = alive(character)
			remote:FireAllClients("Shockwave", root.Position, spec.range)
		end

		local alreadyHit = {}
		local stopAt = os.clock() + (spec.activeTime or 0)
		repeat
			sweep(player, character, spec, direction, alreadyHit)
			task.wait(0.05)
		until os.clock() >= stopAt or not alive(character)
	end)
end

remote.OnServerEvent:Connect(function(player, kind, direction, skillName)
	local state = states[player]
	local character = player.Character
	local humanoid, root = alive(character)
	if not state or not humanoid or isStunned(character) or os.clock() < state.busyUntil then
		return
	end

	-- 클라이언트가 보낸 값은 믿지 않고 확인한다
	if typeof(direction) ~= "Vector3" then
		return
	end
	direction *= Vector3.new(1, 0, 1)
	if not (direction.Magnitude > 0.1 and direction.Magnitude < 10) then
		direction = root.CFrame.LookVector * Vector3.new(1, 0, 1)
	end
	direction = direction.Unit

	if kind == "Attack" then
		if os.clock() - state.lastAttack > Shared.COMBO_RESET then
			state.step = 0
		end
		state.step = state.step % #Shared.Combo + 1
		local spec = Shared.Combo[state.step]
		state.lastAttack = os.clock() + spec.duration
		perform(player, spec, direction, nil)
	elseif kind == "Skill" and typeof(skillName) == "string" then
		local spec = Shared.Skills[skillName]
		if not spec or os.clock() < (state.cooldowns[skillName] or 0) then
			return
		end
		state.cooldowns[skillName] = os.clock() + spec.cooldown
		perform(player, spec, direction, skillName)
	end
end)

---------------------------------------------------------------- 플레이어

local function onCharacter(player, character)
	local state = states[player]
	if state then
		state.busyUntil, state.step, state.cooldowns = 0, 0, {}
	end
	local humanoid = character:WaitForChild("Humanoid")
	humanoid.MaxHealth = Shared.MAX_HEALTH
	humanoid.Health = Shared.MAX_HEALTH
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOn
end

local function onPlayer(player)
	states[player] = { busyUntil = 0, lastAttack = 0, step = 0, cooldowns = {} }

	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local ko = Instance.new("IntValue")
	ko.Name = "KO"
	ko.Parent = stats
	stats.Parent = player

	player.CharacterAdded:Connect(function(character)
		onCharacter(player, character)
	end)
	if player.Character then
		player:LoadCharacter() -- 경기장이 생기기 전에 태어났으면 다시 태어난다
	end
end

Players.PlayerAdded:Connect(onPlayer)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayer, player)
end
Players.PlayerRemoving:Connect(function(player)
	states[player] = nil
end)

---------------------------------------------------------------- 연습 인형

local function spawnDummy(position)
	local description = Instance.new("HumanoidDescription")
	local color = Color3.fromRGB(214, 170, 110)
	description.HeadColor = color
	description.TorsoColor = color
	description.LeftArmColor = color
	description.RightArmColor = color
	description.LeftLegColor = color
	description.RightLegColor = color

	local ok, model = pcall(function()
		return Players:CreateHumanoidModelFromDescription(description, Enum.HumanoidRigType.R15)
	end)
	if not ok then
		warn("연습 인형을 만들지 못했어요:", model)
		return
	end

	model.Name = "Dummy"
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	humanoid.DisplayName = "연습 인형"
	humanoid.MaxHealth = Shared.MAX_HEALTH
	humanoid.Health = Shared.MAX_HEALTH
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOn
	model:PivotTo(CFrame.new(position))
	model.Parent = dummies
	model.HumanoidRootPart:SetNetworkOwner(nil)

	humanoid.Died:Connect(function()
		task.wait(3)
		model:Destroy()
		spawnDummy(position)
	end)
end

for i = 1, Shared.DUMMY_COUNT do
	task.spawn(spawnDummy, Vector3.new((i - (Shared.DUMMY_COUNT + 1) / 2) * 10, 4, 0))
end
