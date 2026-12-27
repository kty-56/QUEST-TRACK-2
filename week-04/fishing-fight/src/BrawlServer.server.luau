-- 서버: 상대의 생각, 피해 판정, 웨이브. 보이는 효과는 전부 클라이언트가 만든다.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local RunService = game:GetService("RunService")
local PhysicsService = game:GetService("PhysicsService")
local Debris = game:GetService("Debris")

local Config = require(ReplicatedStorage:WaitForChild("Brawl"):WaitForChild("Config"))
local Rig = require(ReplicatedStorage.Brawl:WaitForChild("Rig"))
local Clips = require(ReplicatedStorage.Brawl:WaitForChild("Clips"))
local remote = ReplicatedStorage.Brawl:WaitForChild("Remote")

local FLAT = Vector3.new(1, 0, 1)
local random = Random.new()
local simTime = 0 -- 상대에게만 흐르는 시간. 완벽한 회피를 하면 잠깐 느려진다
local slowUntil = 0
local sessions = {} -- [player] = 기술 사용 기록
local rivals = {} -- [model] = 상대 정보
local queue = {} -- 아직 나오지 않은 상대
local waveNumber = 0
local cinema, cinemaTill = nil, 0 -- 필살기 장면이 나오는 동안에는 모두가 멈춘다

for _, name in { "Fighters", "Rivals" } do
	PhysicsService:RegisterCollisionGroup(name)
end
PhysicsService:CollisionGroupSetCollidable("Fighters", "Rivals", false)
PhysicsService:CollisionGroupSetCollidable("Rivals", "Rivals", false)
PhysicsService:CollisionGroupSetCollidable("Fighters", "Fighters", false)
-- 투명한 벽은 플레이어만 막는다. 상대는 넘어 들어오고, 밀려나기도 한다
PhysicsService:RegisterCollisionGroup("Bounds")
PhysicsService:CollisionGroupSetCollidable("Bounds", "Rivals", false)
for _, wall in workspace:WaitForChild("Map"):WaitForChild("Bounds"):GetChildren() do
	wall.CollisionGroup = "Bounds"
end

local rivalFolder = Instance.new("Folder")
rivalFolder.Name = "Rivals"
rivalFolder.Parent = workspace

local function flatUnit(vector, fallback)
	vector *= FLAT
	return if vector.Magnitude > 0.05 then vector.Unit else fallback or Vector3.zAxis
end

local function everyone(...)
	remote:FireAllClients(...)
end

local function alive(player)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 and sessions[player] and sessions[player].ready then
		return character, humanoid, root
	end
	return nil
end

local function upgrade(player, name)
	return player:GetAttribute("Up_" .. name) or 0
end

local function addUlt(player, amount)
	if os.clock() < cinemaTill then
		return
	end
	local value = (player:GetAttribute("Ult") or 0) + amount * (1 + 0.35 * upgrade(player, "spirit"))
	player:SetAttribute("Ult", math.clamp(value, 0, 100))
end

---------------------------------------------------------------- 쓰러지는 몸

local function ragdoll(character, velocity)
	-- 서버의 몸은 늘 똑바로 서 있으므로, 뒤로 꺾인 자세로 바꾼 다음 힘을 푼다
	local geometry = Rig.bind(character)
	local root = character:FindFirstChild("HumanoidRootPart")
	local placed = geometry and root and Rig.place(geometry, Rig.solve(geometry, Clips.Poses.Air, {}), root.CFrame)
	for _, item in character:GetDescendants() do
		if item:IsA("AnimationConstraint") then
			item.Enabled = false
		elseif item:IsA("BasePart") then
			item.CanCollide = item.Name ~= "HumanoidRootPart"
			item.Massless = false
		end
	end
	if placed then
		for name, cf in placed do
			local item = character:FindFirstChild(name)
			if item and name ~= "HumanoidRootPart" then
				item.CFrame = cf
			end
		end
	end
	for _, item in character:GetDescendants() do
		if item:IsA("BasePart") then
			item.AssemblyLinearVelocity = velocity
			item.AssemblyAngularVelocity = Vector3.new(random:NextNumber(-7, 7), random:NextNumber(-5, 5), random:NextNumber(-7, 7))
		end
	end
end

---------------------------------------------------------------- 상대 만들기

local templates = {}
local function template(kind)
	if templates[kind] then
		return templates[kind]
	end
	local spec = Config.Rivals[kind]
	local description = Instance.new("HumanoidDescription")
	for key, value in spec.look do
		description[key] = value
	end
	local skin = spec.skin or Color3.fromRGB(236, 188, 150)
	for _, key in { "HeadColor", "TorsoColor", "LeftArmColor", "RightArmColor", "LeftLegColor", "RightLegColor" } do
		description[key] = skin
	end
	local ok, model = pcall(function()
		return Players:CreateHumanoidModelFromDescriptionAsync(description, Enum.HumanoidRigType.R15)
	end)
	if not ok then
		-- 옷을 못 받아 오면 기본 몸이라도 나오게 한다
		model = Players:CreateHumanoidModelFromDescriptionAsync(Instance.new("HumanoidDescription"), Enum.HumanoidRigType.R15)
	end
	for _, item in model:GetDescendants() do
		if item:IsA("LuaSourceContainer") then
			item:Destroy()
		elseif item:IsA("BasePart") then
			item.CollisionGroup = "Rivals"
			item.CanTouch = false
			item.CanQuery = false
		end
	end
	model:ScaleTo(spec.scale or 1)
	local humanoid = model:FindFirstChildOfClass("Humanoid")
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.BreakJointsOnDeath = false
	humanoid.RequiresNeck = false
	humanoid.AutoRotate = false
	humanoid.MaxHealth = 1000000
	humanoid.Health = 1000000
	humanoid.JumpHeight = 0
	for _, state in { "Climbing", "Swimming", "Seated", "FallingDown", "Ragdoll", "Dead" } do
		humanoid:SetStateEnabled(Enum.HumanoidStateType[state], false)
	end
	templates[kind] = model
	return model
end

local function act(r, clip, options)
	everyone("Act", r.model, clip, options)
end

local function setMode(r, mode, time)
	r.mode = mode
	r.till = simTime + (time or 0)
	r.since = simTime
	r.humanoid:Move(Vector3.zero)
	if mode ~= "wind" and mode ~= "act" then
		r.attack = nil
	end
end

local function push(r, velocity, time)
	if r.spec.poise then
		velocity *= 0.35
	end
	r.shove.VectorVelocity = velocity * FLAT
	r.shove.Enabled = true
	r.shoveTill = simTime + time
	r.shoveDecay = 3.2
end

local function face(r, direction, sharp)
	r.align.Responsiveness = if sharp then 60 else 18
	r.align.CFrame = CFrame.lookAt(Vector3.zero, flatUnit(direction, r.root.CFrame.LookVector))
end

-- 붕 날아서 착지한다(등장, 길이 막혔을 때)
local function leapTo(r, goal, time, height, after)
	r.from, r.goal, r.leapTime, r.leapHeight, r.after = r.root.Position, goal, time, height, after
	setMode(r, "leap", time)
	r.shove.Enabled = false
	r.root.Anchored = true
	act(r, "Enter")
end

local function standHeight(r)
	return r.humanoid.HipHeight + r.root.Size.Y / 2
end

local groundParams = RaycastParams.new()
groundParams.FilterType = Enum.RaycastFilterType.Include
groundParams.FilterDescendantsInstances = { workspace.Terrain, workspace:WaitForChild("Map") }
groundParams.IgnoreWater = true
groundParams.RespectCanCollide = true

local function groundAt(position)
	local hit = workspace:Raycast(Vector3.new(position.X, 14, position.Z), Vector3.new(0, -24, 0), groundParams)
	return if hit then hit.Position.Y else 4
end

local function spawnRival(kind, bonus)
	local spec = Config.Rivals[kind]
	local model = template(kind):Clone()
	local root, humanoid = model.HumanoidRootPart, model:FindFirstChildOfClass("Humanoid")
	model.Name = kind
	local health = math.floor(spec.health * bonus)
	model:SetAttribute("Health", health)
	model:SetAttribute("MaxHealth", health)
	model:SetAttribute("Label", spec.label)
	model:SetAttribute("Boss", spec.boss or false)
	if spec.poise then
		model:SetAttribute("Poise", 1)
	end

	local attachment = Instance.new("Attachment")
	attachment.Parent = root
	local align = Instance.new("AlignOrientation")
	align.Mode, align.Attachment0, align.RigidityEnabled = Enum.OrientationAlignmentMode.OneAttachment, attachment, false
	align.MaxTorque, align.MaxAngularVelocity, align.Responsiveness = math.huge, math.huge, 20
	align.Parent = root
	local shove = Instance.new("LinearVelocity")
	shove.Attachment0, shove.RelativeTo, shove.Enabled = attachment, Enum.ActuatorRelativeTo.World, false
	shove.ForceLimitsEnabled, shove.ForceLimitMode = true, Enum.ForceLimitMode.PerAxis
	shove.MaxAxesForce = Vector3.new(1, 0, 1) * 400000
	shove.Parent = root

	local side = if random:NextNumber() < 0.5 then -1 else 1
	-- 뒷마당이나 옆 좌대에서 뛰어 들어온다
	local start = if random:NextNumber() < 0.6 then Vector3.new(random:NextNumber(-26, 26), 8, random:NextNumber(20, 24)) else Vector3.new(side * 41, 8, -28)
	local target = nil
	for _, player in Players:GetPlayers() do
		local _, _, playerRoot = alive(player)
		target = playerRoot and playerRoot.Position or target
	end
	target = target or Vector3.new(0, 4, 0)
	local angle = random:NextNumber(0, math.pi * 2)
	local goal = Config.clampToArena(target + Vector3.new(math.cos(angle), 0, math.sin(angle)) * random:NextNumber(14, 20))

	model:PivotTo(CFrame.lookAt(start, Vector3.new(goal.X, start.Y, goal.Z)))
	local r = {
		model = model, root = root, humanoid = humanoid, spec = spec, kind = kind, align = align, shove = shove,
		health = health, scale = spec.scale or 1, poise = spec.poise, shoveTill = 0, rest = simTime + random:NextNumber(0.6, 1.6),
		strafe = side, strafeTill = 0, stuck = 0, hits = {}, speed = spec.speed * random:NextNumber(0.94, 1.08), phase = 1,
	}
	rivals[model] = r
	model.Parent = rivalFolder
	pcall(root.SetNetworkOwner, root, nil)
	face(r, goal - start)
	local floor = groundAt(goal)
	task.defer(function()
		if rivals[model] then
			leapTo(r, Vector3.new(goal.X, floor + standHeight(r), goal.Z), 0.95, 15 + random:NextNumber(0, 4), if spec.boss then "roar" else nil)
		end
	end)
	return r
end

---------------------------------------------------------------- 플레이어가 맞을 때

local function dizzy(r, time)
	setMode(r, "dizzy", time)
	r.shove.Enabled = false
	act(r, "Dizzy")
	everyone("Dizzy", r.model, time)
end

local function hurt(player, r, damage, direction, spec)
	local character, humanoid, root = alive(player)
	if not character then
		return false
	end
	local session, now = sessions[player], os.clock()
	if now < session.safeTill then
		if now < session.dodgeTill and not session.perfect then
			-- 아슬아슬하게 피하면 상대의 시간이 느려진다
			session.perfect = true
			slowUntil = now + 1.1
			ReplicatedStorage:SetAttribute("Slow", workspace:GetServerTimeNow() + 1.1)
			addUlt(player, 10)
			remote:FireClient(player, "Perfect")
		end
		return false
	end
	direction = flatUnit(direction, root.CFrame.LookVector)
	if session.guard and not spec.red and root.CFrame.LookVector:Dot(-direction) > -0.3 then
		local window = Config.PARRY_WINDOW + 0.08 * upgrade(player, "guard")
		if now - session.guardAt < window then
			addUlt(player, 9)
			session.parryAt = now
			everyone("Parry", character, r and r.model)
			if r and rivals[r.model] then
				if r.spec.poise then
					r.poise -= 45
				end
				if not r.spec.poise or r.poise <= 0 then
					dizzy(r, 1.7)
				else
					setMode(r, "stun", 0.7)
				end
			end
			return false
		end
		damage *= if upgrade(player, "guard") > 0 then 0 else 0.2
		humanoid.Health = math.max(1, humanoid.Health - damage)
		everyone("Struck", character, math.floor(damage), direction, spec.push * 0.5, "block")
		return true
	end
	humanoid:TakeDamage(damage)
	addUlt(player, damage * 0.25)
	local heavy = spec.push >= 36
	session.safeTill = now + if heavy then 1.35 else 0.35
	everyone("Struck", character, math.floor(damage), direction, spec.push, if heavy then "heavy" else "light")
	return true
end

local function hurtAround(r, position, radius, damage, spec, height)
	for _, player in Players:GetPlayers() do
		local _, _, root = alive(player)
		if root then
			local offset = (root.Position - position) * FLAT
			if offset.Magnitude <= radius + 0.8 and math.abs(root.Position.Y - position.Y) < (height or 8) then
				hurt(player, r, damage, if offset.Magnitude > 0.5 then offset else root.Position - r.root.Position, spec)
			end
		end
	end
end

---------------------------------------------------------------- 상대가 맞을 때

local function countLeft()
	local left = #queue
	for _ in rivals do
		left += 1
	end
	ReplicatedStorage:SetAttribute("Left", left)
	return left
end

local function knockOut(r, velocity, player, wet)
	if not rivals[r.model] then
		return
	end
	rivals[r.model] = nil
	local left = countLeft()
	local final = left == 0 and os.clock() >= cinemaTill
	r.model:SetAttribute("Health", 0)
	r.model:SetAttribute("KO", true)
	r.root.Anchored = false
	r.align.Enabled, r.shove.Enabled = false, false
	r.humanoid.PlatformStand = true
	everyone("KO", r.model, r.root.Position, player and player.Character, wet, final, r.spec.boss)
	ragdoll(r.model, if final then velocity * 0.3 else velocity)
	if final then
		-- 마지막 한 명은 천천히 날아간다
		local gravity = workspace.Gravity
		workspace.Gravity = gravity * 0.12
		task.delay(0.75, function()
			workspace.Gravity = gravity
			for _, item in r.model:GetDescendants() do
				if item:IsA("BasePart") then
					item.AssemblyLinearVelocity *= 2.6
				end
			end
		end)
	end
	Debris:AddItem(r.model, if final then 3.6 else 2.6)
	for _, other in Players:GetPlayers() do
		local _, humanoid = alive(other)
		if humanoid then
			local heal = 7 * upgrade(other, "drain")
			if heal > 0 then
				humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + heal)
			end
		end
	end
	if player then
		player:SetAttribute("KOs", (player:GetAttribute("KOs") or 0) + 1)
		addUlt(player, if wet then 8 else 4)
	end
	if r.spec.boss then
		for _, other in rivals do
			task.delay(random:NextNumber(0.1, 0.5), function()
				knockOut(other, Vector3.new(0, 30, 0) + (other.root.Position - r.root.Position) * FLAT * 2, player, false)
			end)
		end
	end
end

local function awakened(player)
	local session = sessions[player]
	return if session and os.clock() < session.awakeTill then Config.AWAKE.damage else 1
end

-- 자세를 흐트러뜨리지 않는 잔 피해(용오름, 분신)
local function chip(r, player, damage, direction)
	if not rivals[r.model] or r.vault or r.mode == "leap" then
		return
	end
	damage = math.max(1, math.floor(damage * (1 + 0.15 * upgrade(player, "power")) * awakened(player) + 0.5))
	r.health -= damage
	r.lastHitter = player
	r.model:SetAttribute("Health", math.max(0, r.health))
	addUlt(player, damage * 0.1)
	everyone("Hurt", r.model, damage, direction, player.Character, "chip")
	if r.health <= 0 then
		knockOut(r, flatUnit(direction) * 34 + Vector3.new(0, 32, 0), player, false)
	elseif r.spec.poise and r.mode ~= "dizzy" then
		r.poise -= damage
		r.model:SetAttribute("Poise", math.clamp(r.poise / r.spec.poise, 0, 1))
	end
end

local function applyHit(r, player, damage, direction, spec, index)
	if not rivals[r.model] or r.mode == "leap" or r.mode == "blink" then
		return
	end
	local critical = false
	if player then
		damage *= (1 + 0.15 * upgrade(player, "power")) * awakened(player)
		if random:NextNumber() < 0.12 * upgrade(player, "crit") then
			damage *= 2
			critical = true
		end
		spec = table.clone(spec)
		spec.push *= 1 + 0.25 * upgrade(player, "shove")
	end
	local dazed = r.mode == "dizzy"
	if dazed then
		damage *= 1.25
	end
	damage = math.max(1, math.floor(damage + 0.5))
	r.health -= damage
	r.lastHitter = player
	r.model:SetAttribute("Health", math.max(0, r.health))
	direction = flatUnit(direction, Vector3.zAxis)
	if player then
		addUlt(player, damage * 0.1)
	end
	everyone("Hurt", r.model, damage, direction, player and player.Character, if spec.heavy then "heavy" else "light", critical, index)

	if r.health <= 0 then
		knockOut(r, direction * (spec.push * 0.7 + 16) + Vector3.new(0, 20 + (spec.up or 0) * 0.45, 0), player, false)
		return
	end

	-- 덩치와 대장은 버티기 막대가 다 닳아야 휘청인다
	if r.spec.poise and not dazed then
		r.poise -= damage * (if spec.heavy then 1.5 else 1)
		r.model:SetAttribute("Poise", math.clamp(r.poise / r.spec.poise, 0, 1))
		if r.poise <= 0 then
			dizzy(r, 2.8)
			r.poise = r.spec.poise
			r.model:SetAttribute("Poise", 1)
		end
		return
	end
	if r.spec.poise then
		act(r, "HitBody")
		return
	end

	r.humanoid.PlatformStand = false
	if spec.up or r.mode == "air" then
		local up = if spec.up then spec.up else 23
		if spec.up and r.mode == "air" then
			up = math.min(up, 40)
		end
		r.shove.Enabled = false
		r.humanoid:ChangeState(Enum.HumanoidStateType.Freefall)
		r.root.AssemblyLinearVelocity = Vector3.new(0, up, 0)
		push(r, direction * spec.push, 0.55)
		r.shoveDecay = 1.3
		if r.mode ~= "air" then
			act(r, "Air")
		end
		setMode(r, "air", 4)
		face(r, -direction, true)
	elseif r.mode ~= "down" then
		push(r, direction * spec.push, 0.2)
		setMode(r, "stun", spec.stun)
		face(r, -direction, true)
		act(r, if spec.push >= 14 then "HitBody" elseif (index or 1) % 2 == 0 then "HitB" else "HitA")
	end
end

---------------------------------------------------------------- 상대의 공격

local function nearestPlayer(position)
	local best, bestDistance, bestPlayer
	for _, player in Players:GetPlayers() do
		local _, _, root = alive(player)
		if root then
			local distance = ((root.Position - position) * FLAT).Magnitude
			if not best or distance < bestDistance then
				best, bestDistance, bestPlayer = root, distance, player
			end
		end
	end
	return best, bestDistance or math.huge, bestPlayer
end

local lastAttack = 0
local function attackers()
	local count = 0
	for _, r in rivals do
		if r.mode == "wind" or r.mode == "act" then
			count += 1
		end
	end
	return count
end

local function beginAttack(r, name, target, chained)
	local attack = Config.Attacks[name]
	local quicken = if waveNumber > 10 then 0.85 elseif waveNumber <= 1 and not r.spec.boss then 1.35 else 1
	local wind = attack.wind * quicken * (if r.phase == 2 then 0.86 else 1)
	setMode(r, "wind", wind)
	r.attack, r.target, r.wind = attack, target, wind
	r.spun = 0
	lastAttack = simTime
	local direction = flatUnit(target.Position - r.root.Position, r.root.CFrame.LookVector)
	face(r, direction, true)
	if attack.blink then
		-- 연기와 함께 사라졌다가 등 뒤에서 나타난다
		local behind = Config.clampToArena(target.Position - target.CFrame.LookVector * 9)
		everyone("Blink", r.model, r.root.Position, behind)
		r.root.CFrame = CFrame.lookAt(Vector3.new(behind.X, groundAt(behind) + standHeight(r), behind.Z), Vector3.new(target.Position.X, groundAt(behind) + standHeight(r), target.Position.Z))
		direction = flatUnit(target.Position - r.root.Position, direction)
		face(r, direction, true)
	end
	act(r, attack.clip, { wind = wind })
	everyone("Alert", r.model, attack.red or false, wind, chained)
	r.points = nil
	if attack.flight then
		r.points = {}
		for i = 1, attack.count or 1 do
			local spread = if i == 1 then Vector3.zero else Vector3.new(random:NextNumber(-12, 12), 0, random:NextNumber(-12, 12))
			local lead = target.AssemblyLinearVelocity * FLAT * 0.25
			r.points[i] = Config.clampToArena(target.Position + lead + spread)
			everyone("Circle", r.points[i], attack.radius, wind + attack.flight)
		end
	elseif attack.length then
		r.lane = direction
		everyone("Lane", CFrame.lookAt(r.root.Position, r.root.Position + direction), attack.length, attack.width, wind)
	elseif attack.radius then
		r.spot = r.root.Position + direction * (attack.ahead or 0)
		everyone("Circle", r.spot, attack.radius, wind)
	end
end

local function finishAttack(r, attack, pause)
	if attack.next and r.target and r.target.Parent and ((r.target.Position - r.root.Position) * FLAT).Magnitude < Config.Attacks[attack.next].max then
		beginAttack(r, attack.next, r.target, true)
		return
	end
	setMode(r, "recover", pause)
	local rest = r.spec.rest
	r.rest = simTime + random:NextNumber(rest[1], rest[2]) * (if r.phase == 2 then 0.7 else 1)
end

local function shockwave(r, position, reach, attack)
	-- 바닥을 따라 퍼지는 파도: 뛰거나 굴러서 피한다
	everyone("Shock", position, reach, 1.1)
	local start, struck = simTime, {}
	local connection
	connection = RunService.Heartbeat:Connect(function()
		local radius = 4 + (simTime - start) / 1.1 * (reach - 4)
		if radius >= reach then
			connection:Disconnect()
			return
		end
		for _, player in Players:GetPlayers() do
			local _, _, root = alive(player)
			if root and not struck[player] then
				local offset = (root.Position - position) * FLAT
				if math.abs(offset.Magnitude - radius) < 1.8 and root.Position.Y < position.Y + 1.6 then
					struck[player] = true
					hurt(player, r, 12, offset, { push = 40, red = true })
				end
			end
		end
	end)
end

local function strike(r)
	local attack = r.attack
	local direction = flatUnit(r.align.CFrame.LookVector, r.root.CFrame.LookVector)
	local position = r.root.Position
	if attack.flight then
		if attack.clip == "Leap" then
			local goal = r.points[1]
			r.from, r.goal, r.leapTime, r.leapHeight, r.after = position, Vector3.new(goal.X, groundAt(goal) + standHeight(r), goal.Z), attack.flight, 5, "leapHit"
			r.mode, r.till, r.since = "act", simTime + attack.flight, simTime
			r.root.Anchored = true
			return
		end
		for i, point in r.points do
			local floor = Vector3.new(point.X, groundAt(point), point.Z)
			everyone("Bomb", position + Vector3.new(0, 2.5 * r.scale, 0) + direction * 2, floor, attack.flight, r.spec.boss)
			local land = simTime + attack.flight
			task.spawn(function()
				while simTime < land do
					RunService.Heartbeat:Wait()
				end
				everyone("Boom", floor, attack.radius)
				hurtAround(r, floor + Vector3.new(0, 3, 0), attack.radius, attack.damage, attack)
				-- 폭탄은 같은 편도 날려 버린다
				for _, other in rivals do
					local offset = (other.root.Position - floor) * FLAT
					if offset.Magnitude < attack.radius and not r.spec.boss and other.mode ~= "leap" then
						applyHit(other, r.lastHitter, 14, offset, { push = 40, up = 26, heavy = true, stun = 0.8 })
					end
				end
			end)
		end
		finishAttack(r, attack, 0.6)
	elseif attack.length then
		r.mode, r.till, r.since = "act", simTime + attack.length / attack.speed, simTime
		r.struck = {}
		r.shove.VectorVelocity = r.lane * attack.speed
		r.shove.Enabled = true
		r.shoveTill = r.till
		r.shoveDecay = 0
	elseif attack.spins then
		r.mode, r.till, r.since = "act", simTime + 0.66, simTime
	elseif attack.radius then
		everyone("Slam", r.spot, attack.radius)
		hurtAround(r, r.spot, attack.radius, attack.damage, attack)
		if attack.shock then
			shockwave(r, Vector3.new(r.spot.X, position.Y - standHeight(r) + 3.2, r.spot.Z), attack.shock, attack)
		end
		finishAttack(r, attack, 0.75)
	else
		for _, player in Players:GetPlayers() do
			local _, _, root = alive(player)
			if root then
				local offset = (root.Position - position) * FLAT
				if offset.Magnitude < attack.reach and math.abs(root.Position.Y - position.Y) < 6 * r.scale and (offset.Magnitude < 2.5 or offset.Unit:Dot(direction) > attack.dot) then
					hurt(player, r, attack.damage, offset, attack)
				end
			end
		end
		if r.mode == "wind" then
			finishAttack(r, attack, if attack.next then 0.12 else 0.45)
		end
	end
end

---------------------------------------------------------------- 상대의 생각

local function steer(r, goal, speed)
	local position = r.root.Position
	goal = Config.clampToArena(goal)
	local offset = (goal - position) * FLAT
	local move = if offset.Magnitude > 1 then offset.Unit else Vector3.zero
	for _, other in rivals do
		if other ~= r then
			local gap = (position - other.root.Position) * FLAT
			local room = 4.2 * math.max(r.scale, other.scale)
			if gap.Magnitude < room and gap.Magnitude > 0.05 then
				move += gap.Unit * (1 - gap.Magnitude / room) * 1.3
			end
		end
	end
	r.humanoid.WalkSpeed = speed * (if os.clock() < slowUntil then 0.3 else 1)
	r.humanoid:Move(if move.Magnitude > 0.15 then move.Unit else Vector3.zero)
	return offset.Magnitude > 2 and move.Magnitude > 0.15
end

local function think(r, dt)
	local root, position = r.root, r.root.Position
	if r.shove.Enabled then
		if simTime >= r.shoveTill then
			r.shove.Enabled = false
		elseif r.shoveDecay > 0 then
			r.shove.VectorVelocity *= math.exp(-dt * r.shoveDecay)
		end
	end
	if position.Y < Config.WATER_LINE and r.mode ~= "leap" and r.mode ~= "held" then
		everyone("Splash", position, r.scale * 1.2)
		if r.spec.poise then
			-- 덩치와 대장은 물에서 다시 뛰어오른다
			local target = nearestPlayer(position)
			local goal = Config.clampToArena((target and target.Position or Vector3.zero) * 0.6)
			r.health -= math.floor(r.model:GetAttribute("MaxHealth") * 0.12)
			r.model:SetAttribute("Health", math.max(1, r.health))
			r.health = math.max(1, r.health)
			r.model:PivotTo(CFrame.new(position.X, 2, position.Z))
			leapTo(r, Vector3.new(goal.X, groundAt(goal) + standHeight(r), goal.Z), 0.9, 14)
		else
			knockOut(r, root.AssemblyLinearVelocity * 0.4, r.lastHitter, true)
		end
		return
	end

	local mode = r.mode
	if mode == "leap" or (mode == "act" and r.after == "leapHit") then
		local alpha = math.clamp((simTime - r.since) / r.leapTime, 0, 1)
		local at = r.from:Lerp(r.goal, alpha) + Vector3.new(0, math.sin(alpha * math.pi) * r.leapHeight, 0)
		root.CFrame = CFrame.lookAt(at, at + flatUnit(r.goal - r.from, root.CFrame.LookVector))
		if alpha >= 1 then
			local after = r.after
			r.after = nil
			root.Anchored = false
			pcall(root.SetNetworkOwner, root, nil)
			root.AssemblyLinearVelocity = Vector3.zero
			if after == "leapHit" then
				everyone("Slam", r.goal, r.attack.radius)
				hurtAround(r, r.goal, r.attack.radius, r.attack.damage, r.attack)
				finishAttack(r, r.attack, 0.6)
			elseif after == "roar" then
				everyone("Slam", r.goal, 10)
				setMode(r, "recover", 1.5)
				act(r, "Roar")
				everyone("Roar", r.model)
			else
				everyone("Land", r.goal, r.scale)
				act(r, "Land")
				setMode(r, "chase")
			end
		end
		return
	elseif mode == "held" then
		return
	elseif mode == "air" then
		if simTime - r.since > 0.2 and r.humanoid.FloorMaterial ~= Enum.Material.Air and root.AssemblyLinearVelocity.Y < 4 then
			setMode(r, "down", 0.75)
			r.shoveTill = math.min(r.shoveTill, simTime + 0.12)
			r.thrown = nil
			act(r, "Down")
			everyone("Land", position, r.scale * 1.2)
		elseif r.thrown then
			for _, other in rivals do
				if other ~= r and not r.thrown[other] and other.mode ~= "leap" and (other.root.Position - position).Magnitude < 5 then
					r.thrown[other] = true
					applyHit(other, r.lastHitter, 14, r.shove.VectorVelocity, { push = 42, up = 24, heavy = true, stun = 0.8 })
				end
			end
		end
		return
	elseif mode == "down" then
		if simTime >= r.till then
			setMode(r, "getup", 0.6)
			act(r, "GetUp")
		end
		return
	elseif mode == "stun" or mode == "getup" or mode == "dizzy" or mode == "recover" then
		if simTime >= r.till then
			if mode == "dizzy" then
				everyone("Stop", r.model, "Dizzy")
			end
			setMode(r, "chase")
			r.rest = math.max(r.rest, simTime + if mode == "recover" then 0 else 0.35)
		end
		return
	end

	local target, distance, player = nearestPlayer(position)
	if mode == "wind" then
		local attack = r.attack
		if r.target and r.target.Parent and not attack.length and not (attack.radius and not attack.flight and not attack.spins) and simTime < r.till - r.wind * 0.3 then
			face(r, r.target.Position - position)
		end
		if attack.lunge and simTime > r.till - 0.13 and not r.shove.Enabled and distance > 4.5 * r.scale then
			r.shove.VectorVelocity = r.align.CFrame.LookVector * attack.lunge * 1.4
			r.shove.Enabled = true
			r.shoveTill, r.shoveDecay = simTime + 0.18, 2
		end
		if simTime >= r.till + 0.07 then
			strike(r)
		end
		return
	elseif mode == "act" then
		local attack = r.attack
		if attack.length then
			for _, other in Players:GetPlayers() do
				local _, _, playerRoot = alive(other)
				if playerRoot and not r.struck[other] and ((playerRoot.Position - position) * FLAT).Magnitude < attack.width * 0.75 then
					r.struck[other] = true
					hurt(other, r, attack.damage, r.lane, attack)
				end
			end
			local ahead = position + r.lane * 3
			local safe = Config.clampToArena(ahead)
			if simTime >= r.till or ((ahead - safe) * FLAT).Magnitude > 0.5 then
				r.shove.Enabled = false
				finishAttack(r, attack, 1.3)
				if r.mode == "recover" then
					-- 돌진한 뒤에는 지쳐서 잠깐 빈틈이 생긴다
					r.humanoid:Move(Vector3.zero)
					act(r, "Tired")
				end
			end
		elseif attack.spins then
			if target and distance > 3 then
				steer(r, target.Position, 17)
			end
			local index = math.floor((simTime - r.since) / 0.22) + 1
			if index > r.spun and index <= attack.spins then
				r.spun = index
				everyone("Gust", r.model, attack.radius)
				hurtAround(r, position, attack.radius, attack.damage, attack)
			end
			if simTime >= r.till then
				finishAttack(r, attack, 0.8)
			end
		end
		return
	end

	-- 다가가기, 맴돌기, 공격 고르기
	if not target then
		r.humanoid:Move(Vector3.zero)
		return
	end
	local offset = target.Position - position
	face(r, offset)
	if r.spec.boss and r.phase == 1 and r.health < r.model:GetAttribute("MaxHealth") * 0.5 then
		r.phase = 2
		r.speed *= 1.2
		r.model:SetAttribute("Rage", true)
		setMode(r, "recover", 1.4)
		act(r, "Roar")
		everyone("Roar", r.model, true)
		hurtAround(r, position, 14, 4, { push = 44, red = true })
		return
	end

	local limit = 1 + math.ceil(waveNumber / 4) + #Players:GetPlayers() - 1
	if simTime > r.rest and simTime - lastAttack > 0.35 and (r.spec.boss or attackers() < limit) then
		local choices = {}
		for _, name in r.spec.attacks do
			local attack = Config.Attacks[name]
			if distance >= attack.min and distance <= attack.max then
				table.insert(choices, name)
			end
		end
		if #choices > 0 then
			beginAttack(r, choices[random:NextInteger(1, #choices)], target)
			return
		end
	end

	if simTime > r.strafeTill then
		r.strafe = if random:NextNumber() < 0.5 then -1 else 1
		r.strafeTill = simTime + random:NextNumber(1, 2.4)
	end
	local ready = simTime > r.rest
	local keep = r.spec.keep or (if ready then 4.8 * r.scale else 9 * r.scale)
	local toward = flatUnit(offset)
	local side = Vector3.new(-toward.Z, 0, toward.X) * r.strafe
	local goal = target.Position - toward * keep + (if ready and not r.spec.keep then Vector3.zero else side * 5)
	local far = distance > keep + 6
	local moving = steer(r, goal, if far then r.speed * 1.35 elseif ready then r.speed else r.speed * 0.6)
	if moving and (root.AssemblyLinearVelocity * FLAT).Magnitude < 1.2 and os.clock() > slowUntil then
		r.stuck += dt
		if r.stuck > 0.9 then
			r.stuck = 0
			local spot = Config.clampToArena(target.Position - toward * 9)
			leapTo(r, Vector3.new(spot.X, groundAt(spot) + standHeight(r), spot.Z), 0.6, 8)
		end
	else
		r.stuck = 0
	end
	return player
end

-- 필살기: 상대들이 하늘로 끌려 올라갔다가 한꺼번에 날아간다
local function stepCinema()
	local t = os.clock() - cinema.start
	local spec = Config.Moves.Ult
	if not cinema.lifted then
		-- 기를 모으는 기운에 뒤로 밀려난다
		local a = 1 - (1 - math.clamp(t / 0.35, 0, 1)) ^ 3
		for r, hold in cinema.holds do
			if rivals[r.model] and r.root.Parent then
				local at = hold.from:Lerp(hold.back, a)
				r.root.CFrame = CFrame.lookAt(at, Vector3.new(cinema.center.X, at.Y, cinema.center.Z))
			end
		end
	end
	if t >= Config.CINEMA.rise and not cinema.lifted then
		cinema.lifted = true
		for r in cinema.holds do
			if rivals[r.model] then
				r.root.Anchored = true
				act(r, "Air")
			end
		end
	end
	if cinema.lifted and not cinema.struck then
		local a = math.clamp((t - Config.CINEMA.rise) / (Config.CINEMA.hit - Config.CINEMA.rise), 0, 1)
		for r, hold in cinema.holds do
			if rivals[r.model] and r.root.Parent then
				local angle = hold.angle + a * a * 11
				local radius = hold.radius + (hold.near - hold.radius) * a
				local lift = hold.height * (1 - (1 - a) ^ 1.7)
				local at = Vector3.new(cinema.center.X + math.cos(angle) * radius, hold.ground.Y + lift, cinema.center.Z + math.sin(angle) * radius)
				r.root.CFrame = CFrame.new(at) * CFrame.Angles(a * hold.spin, -angle, a * hold.spin * 0.6)
			end
		end
	end
	if t >= Config.CINEMA.hit and not cinema.struck then
		cinema.struck = true
		for r, hold in cinema.holds do
			if rivals[r.model] then
				r.vault = false
				applyHit(r, cinema.player, spec.damage, (r.root.Position - cinema.center) * FLAT, spec, 1)
				if rivals[r.model] then
					r.shove.Enabled = false
					r.root.CFrame = CFrame.lookAt(hold.ground, Vector3.new(cinema.center.X, hold.ground.Y, cinema.center.Z))
					r.root.Anchored = false
					r.root.AssemblyLinearVelocity = Vector3.zero
					pcall(r.root.SetNetworkOwner, r.root, nil)
					dizzy(r, 2.5)
				end
			end
		end
	end
	if os.clock() >= cinemaTill then
		local root = cinema.root
		if root.Parent then
			root.Anchored = false
			pcall(root.SetNetworkOwner, root, cinema.player)
		end
		cinema = nil
	end
end

local function beginCinema(player, character, root)
	cinema = { player = player, root = root, start = os.clock(), center = root.Position, holds = {} }
	cinemaTill = os.clock() + Config.CINEMA.finish
	ReplicatedStorage:SetAttribute("Cinema", workspace:GetServerTimeNow() + Config.CINEMA.finish)
	root.Anchored = true
	for _, r in rivals do
		local position = if r.mode == "leap" or r.after == "leapHit" then r.goal else r.root.Position
		position = Config.clampToArena(position)
		local offset = (position - root.Position) * FLAT
		local back = position
		if offset.Z < 7 or offset.Magnitude < 10 then
			-- 카메라가 있는 앞쪽을 비우고 등 뒤로 늘어선다
			local angle, far = math.rad(random:NextNumber(35, 145)), random:NextNumber(11, 19)
			back = root.Position + Vector3.new(math.cos(angle), 0, math.sin(angle)) * far
		end
		back = Vector3.new(back.X, groundAt(back) + standHeight(r), back.Z)
		offset = (back - root.Position) * FLAT
		cinema.holds[r] = {
			from = r.root.Position, back = back,
			ground = Vector3.new(position.X, groundAt(position) + standHeight(r), position.Z), angle = math.atan2(offset.Z, offset.X), radius = offset.Magnitude,
			near = random:NextNumber(9, 24), height = random:NextNumber(20, 44), spin = random:NextNumber(3, 9),
		}
		r.after, r.thrown = nil, nil
		setMode(r, "held")
		r.vault = true
		r.shove.Enabled = false
		r.root.Anchored = true
		act(r, "HitBody")
	end
	everyone("Ult", character)
end

-- 혼자 할 때 기술표를 열면 상대들이 멈춘다
local paused = false
local function setPaused(on)
	if paused == on then
		return
	end
	paused = on
	for _, r in rivals do
		r.humanoid:Move(Vector3.zero)
		if on then
			r.shove.Enabled = false
		elseif r.mode == "wind" then
			-- 준비 동작이 끊겼으니 처음부터 다시 노린다
			setMode(r, "recover", 0.5)
			everyone("Stop", r.model)
		end
	end
end

RunService.Heartbeat:Connect(function(dt)
	if cinema then
		stepCinema()
		return
	end
	if paused then
		return
	end
	dt = math.min(dt, 0.1)
	if os.clock() < slowUntil then
		dt *= 0.22
	end
	simTime += dt
	for model, r in rivals do
		if not model.Parent or not r.root.Parent then
			rivals[model] = nil
			countLeft()
		else
			think(r, dt)
		end
	end
	for player, session in sessions do
		local character, humanoid, root = alive(player)
		if root and root.Position.Y < Config.WATER_LINE - 0.6 and os.clock() > session.fellAt + 1 then
			session.fellAt = os.clock()
			session.safeTill = os.clock() + 2
			everyone("Splash", root.Position, 1.1)
			humanoid:TakeDamage(humanoid.MaxHealth * 0.15)
			if humanoid.Health > 0 then
				local back = Config.clampToArena(Vector3.new(root.Position.X, 0, root.Position.Z) * 0.55)
				remote:FireClient(player, "Fell")
				task.delay(0.15, function()
					if character.Parent then
						character:PivotTo(CFrame.new(back.X, groundAt(back) + 6, back.Z))
					end
				end)
			end
		end
	end
end)

---------------------------------------------------------------- 플레이어의 행동

local function cooldownOf(player, name)
	return Config.Moves[name].cooldown * 0.86 ^ upgrade(player, "flow")
end

-- 땅을 따라 뻗어 나가는 기술: 장풍, 지진 밟기
local function travel(player, spec, origin, direction)
	local travelled, struck = 0, {}
	while travelled < spec.reach do
		travelled += RunService.Heartbeat:Wait() * spec.speed
		local at = origin + direction * travelled
		for _, r in rivals do
			if not struck[r] and not r.vault and ((r.root.Position - at) * FLAT).Magnitude < spec.radius + r.scale and math.abs(r.root.Position.Y - at.Y) < 7 then
				struck[r] = true
				applyHit(r, player, spec.damage, direction, spec, 1)
			end
		end
	end
end

-- 가까운 상대부터 차례로
local function nearestRivals(position, range)
	local list, distances = {}, {}
	for _, r in rivals do
		local distance = ((r.root.Position - position) * FLAT).Magnitude
		if distance < range and r.mode ~= "leap" and not r.vault then
			table.insert(list, r)
			distances[r] = distance
		end
	end
	table.sort(list, function(a, b)
		return distances[a] < distances[b]
	end)
	return list
end

local specials = {}

-- 용오름: 빨아들여 돌리다가 사방으로 날린다
function specials.Twister(player, spec, character, root, direction)
	local first = nearestRivals(root.Position, spec.reach)[1]
	local center = Config.clampToArena(if first then first.root.Position else root.Position + direction * 14)
	center = Vector3.new(center.X, groundAt(center) + 3, center.Z)
	task.wait(0.22)
	everyone("Twister", character, center, spec.time)
	local caught, start, nextChip = {}, os.clock(), os.clock() + 0.25
	while os.clock() - start < spec.time do
		local dt = RunService.Heartbeat:Wait()
		local now = os.clock()
		for _, r in rivals do
			local offset = (r.root.Position - center) * FLAT
			if not caught[r] and not r.vault and not r.spec.poise and offset.Magnitude < spec.radius and r.mode ~= "leap" and r.mode ~= "held" then
				caught[r] = { angle = math.atan2(offset.Z, offset.X), radius = offset.Magnitude, y = r.root.Position.Y, born = now, near = random:NextNumber(3.5, 8), top = random:NextNumber(9, 20) }
				setMode(r, "held")
				r.lastHitter = player
				r.shove.Enabled = false
				r.root.Anchored = true
				act(r, "Air")
			end
		end
		for r, hold in caught do
			if rivals[r.model] and r.mode == "held" and not r.vault then
				local age = now - hold.born
				hold.radius += (hold.near - hold.radius) * math.min(1, dt * 3.4)
				hold.angle += dt * (5 + 34 / (hold.radius + 1.5))
				local at = Vector3.new(center.X + math.cos(hold.angle) * hold.radius, hold.y + hold.top * (1 - math.exp(-age * 1.8)), center.Z + math.sin(hold.angle) * hold.radius)
				r.root.CFrame = CFrame.new(at) * CFrame.Angles(age * 4, -hold.angle, age * 2)
			end
		end
		if now > nextChip then
			nextChip = now + 0.3
			for _, r in rivals do
				local offset = (r.root.Position - center) * FLAT
				if offset.Magnitude < spec.radius then
					chip(r, player, spec.damage, offset)
				end
			end
		end
	end
	for _, r in rivals do
		local offset = (r.root.Position - center) * FLAT
		if not r.vault and (caught[r] or (r.spec.poise and offset.Magnitude < spec.radius)) then
			if caught[r] then
				r.root.Anchored = false
				pcall(r.root.SetNetworkOwner, r.root, nil)
				r.mode = "stun"
			end
			applyHit(r, player, spec.finish, offset, spec, 1)
		end
	end
end

-- 천둥 심판: 가까운 상대부터 돌아가며 번개가 꽂힌다
function specials.Thunder(player, spec, character, root)
	everyone("Storm", character)
	task.wait(0.55)
	local count = {}
	for _ = 1, spec.count do
		local best
		for _, r in nearestRivals(root.Position, spec.reach) do
			if not best or (count[r] or 0) < (count[best] or 0) then
				best = r
			end
		end
		local spot = if best then best.root.Position else root.Position + Vector3.new(random:NextNumber(-18, 18), 0, random:NextNumber(-18, 18))
		everyone("Bolt", spot)
		for _, r in rivals do
			local offset = (r.root.Position - spot) * FLAT
			if offset.Magnitude < 5.5 and not r.vault then
				local again = count[r] or 0
				count[r] = again + 1
				applyHit(r, player, spec.damage * (if again > 0 then 0.55 else 1), if offset.Magnitude > 0.5 then offset else r.root.Position - root.Position, spec, 1)
			end
		end
		task.wait(0.12)
	end
end

-- 분신 난무: 분신이 돌아가며 때리고, 마지막에 본인이 끝낸다
function specials.Clones(player, spec, character, root, direction)
	local targets, models = {}, {}
	for i, r in nearestRivals(root.Position, spec.reach) do
		if i <= 3 then
			targets[i], models[i] = r, r.model
		end
	end
	everyone("Clones", character, models, root.Position + direction * 9)
	task.wait(0.3)
	for i = 1, spec.count do
		for index, r in targets do
			if (i + index) % math.min(2, #targets) == 0 and rivals[r.model] and not r.vault then
				if not r.spec.poise and r.mode ~= "leap" and r.mode ~= "held" then
					r.shove.Enabled = false
					setMode(r, "stun", 0.7)
					act(r, if i % 2 == 0 then "HitA" else "HitB")
				end
				chip(r, player, spec.damage, r.root.Position - root.Position)
			end
		end
		task.wait(0.105)
	end
	task.wait(0.08)
	for _, r in targets do
		if rivals[r.model] and not r.vault then
			applyHit(r, player, spec.finish, r.root.Position - root.Position, spec, 1)
		end
	end
end

-- 각성: 잠깐 동안 더 세고 빨라진다
function specials.Awaken(player, spec, character, root)
	local session = sessions[player]
	session.awakeTill = os.clock() + spec.time + 0.4
	player:SetAttribute("Awake", workspace:GetServerTimeNow() + spec.time + 0.4)
	task.wait(0.4)
	everyone("Awake", character, spec.time)
	for _, r in nearestRivals(root.Position, spec.reach) do
		applyHit(r, player, 12, r.root.Position - root.Position, { push = 46, up = 22, heavy = true, stun = 0.8 }, 1)
	end
end

local requests = {}

function requests.Ready(player)
	sessions[player].ready = true
end

function requests.Move(player, name, direction)
	local session = sessions[player]
	local spec = Config.Moves[name]
	local character, _, root = alive(player)
	if not character or not spec or typeof(direction) ~= "Vector3" then
		return
	end
	local now = os.clock()
	if cinema and cinema.player == player then
		return
	end
	if name == "Counter" and now - (session.parryAt or -9) > 1.8 then
		return
	end
	if spec.cooldown then
		if now < (session.cool[name] or 0) - 0.25 then
			return
		end
		if name == "Ult" then
			if (player:GetAttribute("Ult") or 0) < 100 or cinema then
				return
			end
			player:SetAttribute("Ult", 0)
		end
		session.cool[name] = now + cooldownOf(player, name)
	end
	session.move, session.moveAt, session.struck, session.guard = name, now, {}, false
	if spec.safe then
		session.safeTill = math.max(session.safeTill, now + spec.safe)
	end
	for _, other in Players:GetPlayers() do
		if other ~= player then
			remote:FireClient(other, "Act", character, spec.clip)
		end
	end
	direction = flatUnit(direction, root.CFrame.LookVector)
	if name == "Ult" then
		beginCinema(player, character, root)
	elseif name == "Palm" or name == "Quake" then
		task.wait(spec.wait or 0.31)
		if alive(player) then
			local origin = root.Position + direction * 2
			everyone(name, character, origin, direction)
			travel(player, spec, origin, direction)
		end
	elseif specials[name] then
		specials[name](player, spec, character, root, direction)
	end
end

function requests.Hit(player, name, index, targets, direction)
	local session = sessions[player]
	local spec = Config.Moves[name]
	local character, _, root = alive(player)
	if not character or not spec or session.move ~= name or typeof(index) ~= "number" or typeof(targets) ~= "table" or typeof(direction) ~= "Vector3" then
		return
	end
	local hit = spec.hits[index]
	local elapsed = os.clock() - session.moveAt
	local early = hit and hit[1] / (if awakened(player) > 1 then Config.AWAKE.speed else 1)
	if not hit or elapsed < early - 0.15 or elapsed > hit[1] + 0.8 then
		return
	end
	local final = spec.last and index == #spec.hits
	local values = if final then table.clone(spec) else spec
	if final then
		for key, value in spec.last do
			values[key] = value
		end
	end
	for i = 1, math.min(#targets, 14) do
		local r = rivals[targets[i]]
		local slot = if spec.once then 1 else index
		session.struck[slot] = session.struck[slot] or {}
		if r and not session.struck[slot][r] then
			local offset = (r.root.Position - root.Position) * FLAT
			if offset.Magnitude < spec.reach + 7 * r.scale + (spec.leap or 0) and not r.vault then
				session.struck[slot][r] = true
				applyHit(r, player, hit[2], if spec.dot == -1 and offset.Magnitude > 1 then offset else direction, values, index)
			end
		end
	end
end

function requests.Grab(player, model, direction)
	local session, spec = sessions[player], Config.Moves.Grab
	local character, _, root = alive(player)
	local r = rivals[model]
	if not character or session.move ~= "Grab" or session.struck.grab or not r or r.vault or typeof(direction) ~= "Vector3" then
		return
	end
	session.struck.grab = true
	if ((r.root.Position - root.Position) * FLAT).Magnitude > spec.reach + 6 or r.mode == "leap" then
		return
	end
	if r.spec.poise and r.mode ~= "dizzy" then
		remote:FireClient(player, "Notice", "너무 무거워! 먼저 휘청이게 만들자")
		return
	end
	setMode(r, "held")
	r.shove.Enabled = false
	r.lastHitter = player
	act(r, "Held")
	r.root.Anchored = true
	local start = os.clock()
	while os.clock() - start < 0.46 do
		if not alive(player) or not rivals[model] then
			break
		end
		local alpha = math.clamp((os.clock() - start - 0.08) / 0.4, 0, 1)
		local spin = CFrame.Angles(0, -math.pi * 2 * alpha * alpha, 0)
		r.root.CFrame = CFrame.new(root.Position) * root.CFrame.Rotation * spin * CFrame.new(0, 0.6, -3.6 - r.scale)
		RunService.Heartbeat:Wait()
	end
	if not rivals[model] then
		return
	end
	r.root.Anchored = false
	pcall(r.root.SetNetworkOwner, r.root, nil)
	r.mode = "stun"
	direction = flatUnit(direction, root.CFrame.LookVector)
	applyHit(r, player, spec.damage, direction, { push = spec.throw * (if r.spec.poise then 2.2 else 1), up = 30, heavy = true, stun = 1 }, 1)
	if rivals[model] then
		if r.spec.poise then
			-- 무거운 상대도 휘청일 때는 던져진다
			r.humanoid:ChangeState(Enum.HumanoidStateType.Freefall)
			r.root.AssemblyLinearVelocity = Vector3.new(0, 30, 0)
			push(r, direction * spec.throw * 2.2, 0.55)
			act(r, "Air")
			setMode(r, "air", 4)
		end
		r.thrown = {}
		r.shoveDecay = 0.5
	end
end

function requests.Dodge(player)
	local session, now = sessions[player], os.clock()
	if now < session.dodgeReady - 0.15 or not alive(player) then
		return
	end
	session.dodgeReady = now + Config.DODGE.cooldown
	session.dodgeTill = now + Config.DODGE.safe
	session.safeTill = math.max(session.safeTill, session.dodgeTill)
	session.perfect, session.guard = false, false
	for _, other in Players:GetPlayers() do
		if other ~= player then
			remote:FireClient(other, "Act", player.Character, "Roll")
		end
	end
end

function requests.Guard(player, on)
	local session = sessions[player]
	on = on == true
	if on and not session.guard then
		session.guardAt = os.clock()
	end
	session.guard = on
	for _, other in Players:GetPlayers() do
		if other ~= player and player.Character then
			remote:FireClient(other, if on then "Act" else "Stop", player.Character, "Block")
		end
	end
end

function requests.Pause(player, on)
	setPaused(on == true and #Players:GetPlayers() == 1)
end

function requests.Pick(player, index)
	local offer = sessions[player].offer
	if offer and offer[index] then
		local name = offer[index]
		sessions[player].offer = nil
		player:SetAttribute("Up_" .. name, upgrade(player, name) + 1)
		if name == "body" then
			local _, humanoid = alive(player)
			if humanoid then
				humanoid.MaxHealth += 30
				humanoid.Health = humanoid.MaxHealth
			end
		end
	end
end

remote.OnServerEvent:Connect(function(player, kind, ...)
	if sessions[player] and requests[kind] then
		requests[kind](player, ...)
	end
end)

---------------------------------------------------------------- 들어오고 나가기

local function onCharacter(player, character)
	local humanoid = character:WaitForChild("Humanoid")
	humanoid.BreakJointsOnDeath = false
	humanoid.MaxHealth = Config.MAX_HEALTH + 30 * upgrade(player, "body")
	humanoid.Health = humanoid.MaxHealth
	humanoid.WalkSpeed = Config.WALK_SPEED
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	local session = sessions[player]
	session.safeTill, session.guard = os.clock() + 2, false
	local function join(item)
		if item:IsA("BasePart") then
			item.CollisionGroup = "Fighters"
		end
	end
	for _, item in character:GetDescendants() do
		join(item)
	end
	character.DescendantAdded:Connect(join)
	humanoid.Died:Connect(function()
		everyone("Fallen", character)
		local root = character:FindFirstChild("HumanoidRootPart")
		ragdoll(character, if root then root.AssemblyLinearVelocity * 0.5 + Vector3.new(0, 18, 0) else Vector3.zero)
	end)
end

local function onPlayer(player)
	sessions[player] = { ready = false, cool = {}, struck = {}, moveAt = 0, safeTill = 0, dodgeTill = 0, dodgeReady = 0, guardAt = 0, fellAt = 0, awakeTill = 0 }
	player:SetAttribute("Ult", 0)
	player:SetAttribute("KOs", 0)
	player.CharacterAdded:Connect(function(character)
		onCharacter(player, character)
	end)
	if player.Character then
		onCharacter(player, player.Character)
	end
end
Players.PlayerAdded:Connect(onPlayer)
Players.PlayerAdded:Connect(function()
	setPaused(false)
end)
Players.PlayerRemoving:Connect(function(player)
	setPaused(false)
	sessions[player] = nil
end)
for _, player in Players:GetPlayers() do
	task.spawn(onPlayer, player)
end
Players.RespawnTime = 4

---------------------------------------------------------------- 웨이브

local function standing()
	local count = 0
	for _, player in Players:GetPlayers() do
		if alive(player) then
			count += 1
		end
	end
	return count
end

local function offerUpgrades()
	local names = {}
	for name in Config.Upgrades do
		table.insert(names, name)
	end
	table.sort(names)
	for player, session in sessions do
		if session.ready then
			random:Shuffle(names)
			session.offer = { names[1], names[2], names[3] }
			remote:FireClient(player, "Offer", session.offer)
		end
	end
	local limit = os.clock() + 20
	repeat
		task.wait(0.1)
		local waiting = false
		for _, session in sessions do
			waiting = waiting or session.offer ~= nil
		end
	until not waiting or os.clock() > limit
	for player, session in sessions do
		if session.offer then
			requests.Pick(player, random:NextInteger(1, 3))
			remote:FireClient(player, "OfferEnd")
		end
	end
end

task.spawn(function()
	for kind in Config.Rivals do
		task.spawn(template, kind)
	end
end)

local function runWave(number)
	waveNumber = number
	local plan = Config.Waves[(number - 1) % #Config.Waves + 1]
	local lap = math.floor((number - 1) / #Config.Waves)
	local crowd = math.max(1, #Players:GetPlayers())
	local bonus = (1 + (number - 1) * 0.05 + lap * 0.5) * (1 + (crowd - 1) * 0.4)
	queue = {}
	for _, kind in plan.list do
		table.insert(queue, kind)
	end
	for _ = 1, lap + (crowd - 1) * 2 do
		table.insert(queue, ({ "quick", "rookie", "kicker", "bomber" })[random:NextInteger(1, 4)])
	end
	ReplicatedStorage:SetAttribute("Wave", number)
	ReplicatedStorage:SetAttribute("Total", #queue)
	countLeft()
	everyone("Wave", number, plan.title, plan.boss or false)
	task.wait(1.6)

	local field = 4 + crowd
	local nextSpawn = 0
	while true do
		while cinema or paused do
			task.wait(0.1)
		end
		local count = 0
		for _ in rivals do
			count += 1
		end
		if #queue > 0 and count < field and os.clock() > nextSpawn then
			nextSpawn = os.clock() + 0.45
			spawnRival(table.remove(queue, 1), bonus)
		elseif #queue == 0 and count == 0 then
			return true
		end
		if standing() == 0 then
			return false
		end
		task.wait(0.1)
	end
end

local function clearField()
	queue = {}
	for model in rivals do
		model:Destroy()
	end
	table.clear(rivals)
	countLeft()
end

-- Studio 에서 시험할 때만: ReplicatedStorage 에 TestWave 값을 넣으면 그 웨이브부터 시작한다
local number = if RunService:IsStudio() then ReplicatedStorage:GetAttribute("TestWave") or 1 else 1
while true do
	while standing() == 0 do
		task.wait(0.2)
	end
	if runWave(number) then
		task.wait(1.6)
		for _, player in Players:GetPlayers() do
			local _, humanoid = alive(player)
			if humanoid then
				humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + humanoid.MaxHealth * 0.4)
			end
		end
		everyone("Clear", number)
		task.wait(if number % 5 == 0 then 3 else 1.5)
		offerUpgrades()
		number += 1
		task.wait(0.5)
	else
		everyone("Defeat", number)
		task.wait(2)
		clearField()
		task.wait(2.5)
	end
end
