-- 클라이언트: 조작과 손맛. 내 공격은 여기서 바로 보여 주고, 피해는 서버가 정한다.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local Debris = game:GetService("Debris")

local Brawl = ReplicatedStorage:WaitForChild("Brawl")
local Config = require(Brawl:WaitForChild("Config"))
local Motion = require(Brawl:WaitForChild("Motion"))
local Fx = require(Brawl:WaitForChild("Fx"))
local Sound = require(Brawl:WaitForChild("Sound"))
local Hud = require(Brawl:WaitForChild("Hud"))
local Cinema = require(Brawl:WaitForChild("Cinema"))
local remote = Brawl:WaitForChild("Remote")
local controls = Brawl:WaitForChild("Controls")

local player = Players.LocalPlayer
local rivals = workspace:WaitForChild("Rivals")
local FLAT = Vector3.new(1, 0, 1)
local Moves = Config.Moves

local character, humanoid, root, shove
local started = false
local current -- 지금 하는 기술
local lockTill, stunTill, comboTill, sweepTill, dodgeReady, safeUi = 0, 0, 0, 0, 0, 0
local comboIndex, buffered, bufferTill = 0, nil, 0
local guarding, diving, fallen = false, false, nil
local shoveTill, shoveDecay = 0, 0
local guardHeld, counterTill, bashReady = false, 0, 0
local lastFrame = 0
local cool = {}

local function flatUnit(vector, fallback)
	vector *= FLAT
	return if vector.Magnitude > 0.05 then vector.Unit else fallback or Vector3.zAxis
end

---------------------------------------------------------------- 캐릭터

local function onCharacter(model)
	character = model
	humanoid = model:WaitForChild("Humanoid")
	root = model:WaitForChild("HumanoidRootPart")
	current, guarding, diving, fallen, buffered = nil, false, false, nil, nil
	lockTill, stunTill = 0, 0
	local attachment = root:WaitForChild("RootAttachment", 3) or Instance.new("Attachment", root)
	shove = Instance.new("LinearVelocity")
	shove.Name = "Shove"
	shove.Attachment0, shove.RelativeTo, shove.Enabled = attachment, Enum.ActuatorRelativeTo.World, false
	shove.ForceLimitsEnabled, shove.ForceLimitMode, shove.MaxAxesForce = true, Enum.ForceLimitMode.PerAxis, Vector3.new(1, 0, 1) * 300000
	shove.Parent = root
	for _, state in { "FallingDown", "Ragdoll", "Climbing" } do
		humanoid:SetStateEnabled(Enum.HumanoidStateType[state], false)
	end
	for _ = 1, 40 do
		if Motion.add(model) then
			break
		end
		task.wait(0.1)
	end
	if not player:HasAppearanceLoaded() then
		player.CharacterAppearanceLoaded:Wait()
	end
	task.wait(0.2)
	Motion.refit(model)
end
player.CharacterAdded:Connect(onCharacter)
if player.Character then
	task.spawn(onCharacter, player.Character)
end

local function watchOther(other)
	local function add(model)
		model:WaitForChild("HumanoidRootPart", 10)
		task.wait(1)
		Motion.add(model)
	end
	if other ~= player then
		other.CharacterAdded:Connect(add)
		if other.Character then
			task.spawn(add, other.Character)
		end
	end
end
Players.PlayerAdded:Connect(watchOther)
for _, other in Players:GetPlayers() do
	watchOther(other)
end

local function ensure(model)
	if model and model.Parent == rivals and not model:GetAttribute("KO") then
		Motion.add(model, { rival = true, color = if model:GetAttribute("Boss") then Fx.HOT else Color3.fromRGB(255, 120, 104) })
	end
end
rivals.ChildAdded:Connect(function(model)
	model:WaitForChild("HumanoidRootPart", 5)
	task.wait()
	ensure(model)
end)

local function push(velocity, time, decay)
	if shove then
		shove.VectorVelocity = velocity * FLAT
		shove.Enabled = true
		shoveTill, shoveDecay = os.clock() + time, decay or 0
	end
end

local function able()
	return started and humanoid and root and root.Parent and humanoid.Health > 0 and not Cinema.mine
end

-- 각성하면 동작까지 빨라진다. 서버가 시간을 재는 기술은 그대로 둔다
local function awakeLeft()
	return math.max(0, (player:GetAttribute("Awake") or 0) - workspace:GetServerTimeNow())
end
local function rateOf(spec)
	return if #spec.hits > 0 and awakeLeft() > 0 then Config.AWAKE.speed else 1
end

-- 기술마다 다른 잔상 색
local GHOSTS = {
	Dash = Fx.HOT, Upper = Fx.WARM, Rush = Color3.fromRGB(255, 120, 160), Spin = Fx.WARM, Tornado = Color3.fromRGB(140, 236, 170), Bash = Fx.HOT, Counter = Fx.AQUA,
	Blink = Color3.fromRGB(158, 104, 255), Sweep = Color3.fromRGB(140, 236, 170),
}

-- 결정타: 화면이 순간 흑백으로 갈라지고 속도선이 모인다(너무 자주 나오지는 않게)
local function finisher(color)
	if os.clock() - lastFrame > 0.7 then
		lastFrame = os.clock()
		Fx.impactFrame(0.05)
		Fx.speedLines(0.22, 0.8, color)
	end
end

---------------------------------------------------------------- 겨누기

local function lookDirection()
	return flatUnit(workspace.CurrentCamera.CFrame.LookVector, root.CFrame.LookVector)
end

local function wishDirection()
	return if humanoid.MoveDirection.Magnitude > 0.1 then flatUnit(humanoid.MoveDirection) else lookDirection()
end

local function eachRival()
	local list = {}
	for _, model in rivals:GetChildren() do
		local other = model:FindFirstChild("HumanoidRootPart")
		if other and not model:GetAttribute("KO") then
			table.insert(list, { model, other })
		end
	end
	return list
end

local function aim(range)
	local wish = wishDirection()
	local best, bestScore, bestOffset
	for _, pair in eachRival() do
		local offset = (pair[2].Position - root.Position) * FLAT
		local distance = offset.Magnitude
		if distance < range and math.abs(pair[2].Position.Y - root.Position.Y) < 11 then
			local score = distance * (1.6 - 0.6 * (if distance > 0.5 then offset.Unit:Dot(wish) else 1))
			if not best or score < bestScore then
				best, bestScore, bestOffset = pair[1], score, offset
			end
		end
	end
	if best then
		return flatUnit(bestOffset, wish), best, bestOffset.Magnitude
	end
	return wish, nil, range
end

local function face(direction)
	root.CFrame = CFrame.lookAt(root.Position, root.Position + direction)
end

local function inReach(spec, direction)
	local list = {}
	for _, pair in eachRival() do
		local scale = pair[1]:GetScale()
		local offset = (pair[2].Position - root.Position) * FLAT
		local distance = offset.Magnitude - (scale - 1) * 2.4
		if distance < spec.reach and math.abs(pair[2].Position.Y - root.Position.Y) < 8 + scale * 2 and (distance < 2.4 or offset.Unit:Dot(direction) > spec.dot) then
			table.insert(list, pair[1])
		end
	end
	return list
end

---------------------------------------------------------------- 안내: 한 번에 하나씩

local guideStep, guideCount = 1, 0
local KEYS = {
	KeyboardAndMouse = { Attack = "클릭", Dodge = "Shift", Guard = "F", Dash = "Q", Upper = "E", Tornado = "R", Rush = "Z", Grab = "X", Palm = "C", Blink = "V", Quake = "B", Twister = "1", Thunder = "2", Clones = "3", Awaken = "4", Ult = "G", List = "T" },
	Gamepad = { Attack = "X", Dodge = "B", Guard = "L1", Dash = "Y", Upper = "R1", Tornado = "L2", Rush = "←", Grab = "↑", Palm = "→", Blink = "R3", Quake = "L3", Twister = "L1+←", Thunder = "L1+↑", Clones = "L1+→", Awaken = "L1+↓", Ult = "R2", List = "↓" },
	Touch = {},
}
local function keyName(name)
	local names = KEYS[UserInputService.PreferredInput.Name] or KEYS.KeyboardAndMouse
	return names[name]
end
local function mark(name, fallback)
	return '<font color="#FFB858"><b>' .. (keyName(name) or fallback) .. "</b></font>"
end
local GUIDES = {
	function() return mark("Attack", "주먹 단추") .. " 을 이어서 눌러 때려 보자" end,
	function() return "느낌표가 뜨면 " .. mark("Dodge", "구르기 단추") .. " 로 굴러 피하자" end,
	function()
		if Hud.touch then
			return "동그란 단추로 기술을 써 보자"
		end
		return mark("Dash", "") .. "  " .. mark("Upper", "") .. "  " .. mark("Tornado", "") .. "  기술을 써 보자"
	end,
	function() return mark("Grab", "던지기 단추") .. " 로 잡아서 물에 던지면 바로 KO!" end,
	function()
		if Hud.touch then
			return "금색 단추는 특별 스킬이야. 하나 써 보자"
		end
		return mark("Twister", "") .. "  " .. mark("Thunder", "") .. "  " .. mark("Clones", "") .. "  " .. mark("Awaken", "") .. "  금색 특별 스킬을 써 보자"
	end,
}
local function refreshGuide()
	if not started then
		Hud.setGuide(nil)
	elseif (player:GetAttribute("Ult") or 0) >= 100 then
		Hud.setGuide("힘이 가득 찼어!  " .. mark("Ult", "큰 단추") .. "  우주 종말권")
	else
		Hud.setGuide(GUIDES[guideStep] and GUIDES[guideStep]())
	end
end
local function guideDone(step, need)
	if guideStep == step then
		guideCount += 1
		if guideCount >= (need or 1) then
			guideStep += 1
			guideCount = 0
			refreshGuide()
		end
	end
end

---------------------------------------------------------------- 공격

local function chest(model)
	local body = model:FindFirstChild("UpperTorso") or model:FindFirstChild("HumanoidRootPart")
	return body and body.Position
end

local function strikeFeedback(targets, spec, heavy, direction)
	local stop = if heavy then 0.1 else 0.05
	for i, model in targets do
		local position = chest(model)
		if position then
			local at = position - flatUnit(position - root.Position) * 0.9 + Vector3.new(0, 0.4, 0)
			if i <= 5 then
				Fx.impact(at, direction, if heavy then "heavy" else "light")
			end
			Fx.flash(model, Color3.new(1, 1, 1), 0.12)
			Motion.freeze(model, stop + 0.02, if heavy then 0.16 else 0.09)
		end
		Hud.combo()
	end
	Motion.freeze(character, stop)
	Sound.play(if heavy then "heavy" else "light")
	Fx.shake(if heavy then 0.62 else 0.3)
	Fx.push(direction, if heavy then 0.55 else 0.2)
	if heavy then
		Fx.zoom(-5)
		finisher()
	end
	guideDone(1, 4)
end

local function begin(name, direction, target, distance)
	local spec = Moves[name]
	local now = os.clock()
	local rate = rateOf(spec)
	current = { name = name, spec = spec, start = now, direction = direction, target = target, distance = distance, hit = 1, rate = rate }
	lockTill = now + spec.lock / rate
	buffered = nil
	if guarding then
		guarding = false
		remote:FireServer("Guard", false)
	end
	humanoid.AutoRotate = false
	face(direction)
	Motion.play(character, spec.clip, { speed = rate })
	local ghost = GHOSTS[name] or (rate > 1 and Fx.WARM)
	if ghost then
		Fx.trailOf(character, math.min(0.75, spec.lock * 0.7), ghost, 0.06, 0.24)
	end
	if spec.label or name == "Bash" or name == "Counter" or name == "Sweep" then
		Hud.moveName(name)
	end
	remote:FireServer("Move", name, direction)
	Sound.play(if spec.heavy then "swingBig" else "swing")
	return spec
end

local function canAct()
	return able() and os.clock() > stunTill and os.clock() > safeUi and not fallen and not diving and not Hud.offerOpen()
end

local function attack()
	local now = os.clock()
	if not canAct() then
		return
	end
	if humanoid.FloorMaterial == Enum.Material.Air and root.Position.Y > 8.4 then
		if now > lockTill then
			diving = true
			current = nil
			humanoid.AutoRotate = false
			local direction = aim(16)
			face(direction)
			Motion.play(character, "Dive")
			remote:FireServer("Move", "Dive", direction)
			push(direction * 26, 0.6, 1)
			root.AssemblyLinearVelocity = Vector3.new(0, 12, 0)
			task.delay(0.09, function()
				if diving and root.Parent then
					root.AssemblyLinearVelocity = Vector3.new(0, -95, 0)
				end
			end)
			Sound.play("swingBig")
		end
		return
	end
	if now < counterTill then
		-- 받아친 바로 다음의 한 방
		counterTill, comboIndex = 0, 0
		Hud.clearNotice()
		begin("Counter", aim(18))
		return
	end
	if guarding and now > bashReady then
		bashReady, comboIndex = now + 1.2, 0
		begin("Bash", aim(15))
		return
	end
	if now < lockTill then
		buffered, bufferTill = "Attack", now + 0.32
		return
	end
	if now < sweepTill then
		sweepTill = 0
		comboIndex = 0
		begin("Sweep", aim(14))
		return
	end
	comboIndex = if now < comboTill then comboIndex % #Config.Combo + 1 else 1
	local spec = begin(Config.Combo[comboIndex], aim(15))
	comboTill = lockTill + 0.5
end

local function cooldown(name)
	return Moves[name].cooldown * 0.86 ^ (player:GetAttribute("Up_flow") or 0)
end

local function skill(name)
	local now = os.clock()
	if name == "Ult" then
		-- 필살기는 맞거나 넘어진 동안에도 쓸 수 있다
		if not able() or Hud.offerOpen() then
			return
		end
	elseif not canAct() then
		if able() and not Hud.offerOpen() and (fallen or now <= stunTill) and now >= (cool[name] or 0) then
			-- 맞는 동안 누른 기술은 일어나자마자 나간다
			buffered, bufferTill = name, if fallen then now + 1.3 else stunTill + 0.25
		end
		return
	end
	if name == "Ult" then
		if (player:GetAttribute("Ult") or 0) < 100 then
			Sound.play("empty")
			return
		end
	elseif now < (cool[name] or 0) then
		Sound.play("empty")
		return
	end
	if name == "Ult" then
		current, fallen, diving, stunTill, lockTill = nil, nil, false, 0, 0
	end
	if current and current.name == "Grab" and now < lockTill then
		return
	end
	-- 기술은 약한 공격을 끊고 바로 나간다. 다른 기술이 끝나기 전이면 잠깐 기억해 둔다
	if now < lockTill and current and current.spec.cooldown then
		buffered, bufferTill = name, now + 0.4
		return
	end
	comboIndex = 0
	cool[name] = now + cooldown(name)
	Hud.pulse(name)
	guideDone(3, 2)
	local direction, target, distance = aim(({ Palm = 60, Dash = 34, Quake = 42, Blink = 32, Twister = 44, Thunder = 50, Clones = 44 })[name] or 16)
	begin(name, direction, target, distance)
	if name == "Ult" then
		refreshGuide()
	elseif Moves[name].special then
		guideDone(5)
		Hud.cutIn(name, character)
		Sound.play("cutin")
		Fx.speedLines(0.4, 0.9)
		if name == "Clones" then
			Sound.play("seal")
			Fx.aura(character, 1.2, Color3.fromRGB(255, 104, 168))
		elseif name == "Awaken" then
			Fx.aura(character, 0.45, Fx.WARM)
		else
			Fx.aura(character, 0.5, if name == "Twister" then Fx.AQUA else Color3.fromRGB(146, 176, 255))
		end
	elseif name == "Quake" then
		Fx.aura(character, 0.25, Fx.HOT)
	elseif name == "Palm" then
		Fx.aura(character, 0.28, Fx.AQUA)
	elseif name == "Grab" then
		guideDone(4)
	end
end

local function dodge()
	local now = os.clock()
	-- 가볍게 맞았을 때는 굴러서 빠져나올 수 있다
	local slip = able() and not fallen and not diving and not Hud.offerOpen() and stunTill - now < 0.16
	if not (canAct() or slip) or now < dodgeReady or (current and current.name == "Grab" and now < lockTill) then
		return
	end
	stunTill = 0
	dodgeReady = now + Config.DODGE.cooldown
	local direction = if humanoid.MoveDirection.Magnitude > 0.1 then flatUnit(humanoid.MoveDirection) else root.CFrame.LookVector
	current, buffered, guarding = nil, nil, false
	lockTill = now + Config.DODGE.time * 0.82
	sweepTill = now + Config.DODGE.time + 0.38
	humanoid.AutoRotate = false
	face(direction)
	Motion.play(character, "Roll")
	push(direction * Config.DODGE.speed, Config.DODGE.time, 1.4)
	Fx.trailOf(character, 0.26, Fx.CREAM, 0.07, 0.2)
	remote:FireServer("Dodge")
	Sound.play("dodge")
	Fx.dust(root.Position - Vector3.new(0, 2.6, 0), 7, 0.8)
	guideDone(2)
end

local function setGuard(on)
	if on then
		if not canAct() or (current and current.spec.cooldown and os.clock() < lockTill) then
			return
		end
		current = nil
		lockTill = 0
		guarding = true
		Motion.play(character, "Block")
		remote:FireServer("Guard", true)
		guideDone(2)
	elseif guarding then
		guarding = false
		Motion.stop(character, "Block")
		remote:FireServer("Guard", false)
	end
end

local function overButton()
	if UserInputService.PreferredInput == Enum.PreferredInput.Touch then
		return false
	end
	local mouse = UserInputService:GetMouseLocation()
	local inset = game:GetService("GuiService"):GetGuiInset()
	for _, item in player.PlayerGui:GetGuiObjectsAtPosition(mouse.X - inset.X, mouse.Y - inset.Y) do
		if item:IsA("GuiButton") or item.Name == "MoveList" or item.Name == "Offer" then
			return true
		end
	end
	return false
end

for name, button in Hud.buttons do
	controls[name].Touch.UIButton = button
end
Hud.onList = function(open)
	remote:FireServer("Pause", open)
end
local holding = false
controls.Attack.Pressed:Connect(function()
	if not overButton() then
		holding = true
		attack()
	end
end)
controls.Attack.Released:Connect(function()
	holding = false
end)
controls.Dodge.Pressed:Connect(dodge)
controls.Guard.Pressed:Connect(function()
	guardHeld = true
	setGuard(true)
end)
controls.Guard.Released:Connect(function()
	guardHeld = false
	setGuard(false)
end)
-- 패드에서는 막기를 누른 채 방향 단추를 누르면 특별 스킬이 나간다
local PAD = { Rush = "Twister", Grab = "Thunder", Palm = "Clones", List = "Awaken" }
local function padSpecial(name)
	return guardHeld and PAD[name] and UserInputService.PreferredInput == Enum.PreferredInput.Gamepad and PAD[name]
end
for _, list in { Config.Skills, Config.Specials, { "Ult" } } do
	for _, name in list do
		controls[name].Pressed:Connect(function()
			skill(padSpecial(name) or name)
		end)
	end
end
controls.List.Pressed:Connect(function()
	local special = padSpecial("List")
	if special then
		skill(special)
	else
		Hud.toggleList()
	end
end)
UserInputService.InputBegan:Connect(function(input)
	if Hud.offerOpen() then
		local index = ({ [Enum.KeyCode.One] = 1, [Enum.KeyCode.Two] = 2, [Enum.KeyCode.Three] = 3 })[input.KeyCode]
		if index then
			Hud.choose(index)
		end
	end
end)

---------------------------------------------------------------- 기술이 진행되는 동안

local function runMove(now)
	local spec, elapsed = current.spec, (now - current.start) * current.rate
	local direction = current.direction

	if current.name == "Blink" and not current.blinked and elapsed >= 0.12 then
		-- 상대 등 뒤로 순간 이동
		current.blinked = true
		local violet = GHOSTS.Blink
		local target = current.target and current.target.Parent and current.target:FindFirstChild("HumanoidRootPart")
		local spot = if target then target.Position + direction * (3.6 + current.target:GetScale()) else root.Position + direction * 15
		spot = Config.clampToArena(spot)
		if target and ((spot - target.Position) * FLAT).Magnitude < 2.6 then
			spot = target.Position - direction * 4.4
		end
		local floor = Fx.floorBelow(Vector3.new(spot.X, root.Position.Y, spot.Z))
		Fx.afterimage(character, violet, 0.55, 0.25)
		Fx.dust(root.Position, 10, 1.4)
		root.CFrame = CFrame.new(spot.X, floor.Y + humanoid.HipHeight + root.Size.Y / 2 + 0.1, spot.Z)
		root.AssemblyLinearVelocity = Vector3.zero
		if target then
			direction = flatUnit(target.Position - root.Position, direction)
			current.direction = direction
		end
		face(direction)
		Fx.afterimage(character, violet, 0.3, 0.4)
		Fx.light(root.Position, violet, 22, 6, 0.35)
		Fx.speedLines(0.16, 0.7, Color3.fromRGB(214, 190, 255))
		Sound.play("blink")
	end

	if spec.lunge and not current.lunged and elapsed >= spec.lunge[1] then
		current.lunged = true
		local gap = if current.target then math.clamp(current.distance - 3.7 * current.target:GetScale(), 0, 11) else 1.6
		push(direction * gap / spec.lunge[2], spec.lunge[2], 0)
	elseif spec.dash and not current.lunged and elapsed >= spec.dash[1] then
		current.lunged = true
		push(direction * spec.dash[3], spec.dash[2], 0)
		Fx.dust(root.Position - Vector3.new(0, 2.6, 0), 12, 1.1)
		Fx.zoom(9)
	end
	if spec.slash and not current.slashed and spec.hits[1] and elapsed >= spec.hits[1][1] - 0.07 then
		current.slashed = true
		local height = spec.slash[4] or 0.3
		Fx.slash(CFrame.lookAt(root.Position, root.Position + direction), spec.slash[1], spec.slash[2], spec.slash[3], if spec.heavy or spec.last then Fx.HOT else Fx.WARM, height)
		if current.name == "Tornado" then
			for i = 1, 3 do
				task.delay(i * 0.16, function()
					if current and current.name == "Tornado" and root.Parent then
						Fx.slash(CFrame.new(root.Position), 8.5 + i * 0.4, 0, 350, Fx.WARM, 0.3 + i * 0.25)
						Sound.play("swing")
					end
				end)
			end
		end
	end

	local hit = spec.hits[current.hit]
	if hit and elapsed >= hit[1] then
		local index = current.hit
		current.hit += 1
		local final = index == #spec.hits
		if not (spec.once and current.struck) then
			local targets = inReach(spec, direction)
			if #targets > 0 then
				current.struck = true
				remote:FireServer("Hit", current.name, index, targets, direction)
				strikeFeedback(targets, spec, spec.heavy or (final and spec.last ~= nil), direction)
				if spec.dash then
					push(direction * 14, 0.1, 0)
				end
			elseif current.name == "Rush" and index % 2 == 0 then
				Sound.play("swing")
			end
		end
	end

	if current.name == "Grab" then
		if not current.grabbed and elapsed >= 0.1 then
			current.grabbed = true
			local best = inReach(spec, direction)[1]
			local heavy = best and best:GetAttribute("Poise") and (best:GetAttribute("DizzyTill") or 0) < now
			if best then
				current.throw = wishDirection()
				remote:FireServer("Grab", best, current.throw)
				Sound.play("block")
			end
			if not best or heavy then
				Motion.play(character, "GrabMiss")
				lockTill = now + 0.3
				current.throw = nil
				if not best then
					cool.Grab = now + 1.5
					Hud.notice("가까이 붙어서 잡아 보자")
				end
			end
		elseif current.throw and elapsed < 0.55 then
			local alpha = math.clamp((elapsed - 0.1) / 0.4, 0, 1)
			face(flatUnit(direction:Lerp(current.throw, alpha) + root.CFrame.RightVector * 0.001))
		elseif current.throw and not current.thrown then
			current.thrown = true
			Sound.play("swingBig")
			Fx.shake(0.5)
			Fx.push(current.throw, 0.6)
			Fx.dust(root.Position - Vector3.new(0, 2.6, 0), 10, 1)
		end
	end
	if elapsed > spec.lock then
		current = nil
	end
end

local function landDive()
	diving = false
	Motion.play(character, "DiveLand")
	lockTill = os.clock() + Moves.Dive.lock
	shove.Enabled = false
	Fx.boom(root.Position, 9, Fx.WARM)
	Fx.dust(root.Position, 16, 1.5)
	Fx.shake(0.7)
	Sound.play("boom", nil, 0.7)
	-- 떨어진 때가 맞는 때라서 서버에 다시 알린다
	remote:FireServer("Move", "Dive", root.CFrame.LookVector)
	local targets = inReach(Moves.Dive, root.CFrame.LookVector)
	if #targets > 0 then
		remote:FireServer("Hit", "Dive", 1, targets, root.CFrame.LookVector)
		strikeFeedback(targets, Moves.Dive, true, root.CFrame.LookVector)
	end
end

local wetted = {}
local lastRefresh = 0
RunService.Heartbeat:Connect(function(dt)
	local now = os.clock()
	if able() then
		if shove.Enabled then
			if now > shoveTill then
				shove.Enabled = false
			elseif shoveDecay > 0 then
				shove.VectorVelocity *= math.exp(-dt * shoveDecay)
			end
		end
		if current then
			runMove(now)
		end
		if diving and humanoid.FloorMaterial ~= Enum.Material.Air and root.AssemblyLinearVelocity.Y > -30 then
			landDive()
		elseif diving and root.Position.Y < 2 then
			diving = false
			Motion.stop(character)
		end
		if fallen then
			if fallen.stage == "air" and now > fallen.at + 0.2 and humanoid.FloorMaterial ~= Enum.Material.Air then
				fallen.stage, fallen.at = "down", now
				shove.Enabled = false
				Motion.play(character, "Down")
				Fx.dust(root.Position, 8, 1)
				Sound.play("ko", nil, 0.5)
			elseif fallen.stage == "down" and now > fallen.at + 0.4 then
				fallen.stage, fallen.at = "up", now
				Motion.play(character, "GetUp")
			elseif fallen.stage == "up" and now > fallen.at + 0.5 then
				fallen = nil
			end
		end

		if guardHeld and not guarding and not current and now > lockTill and not holding and not buffered then
			setGuard(true)
		end
		if guarding then
			local direction, target = aim(26)
			if target then
				root.CFrame = root.CFrame:Lerp(CFrame.lookAt(root.Position, root.Position + direction), math.min(1, dt * 16))
			end
		end
		local busy = now < lockTill or now < stunTill or fallen or diving
		humanoid.AutoRotate = not busy and not guarding
		local speed = Config.WALK_SPEED
		if fallen or now < stunTill then
			speed = 0
		elseif current and current.spec.move then
			speed = current.spec.move
		elseif busy then
			speed = 3
		elseif guarding then
			speed = 7
		end
		if awakeLeft() > 0 then
			speed *= 1.25
			if speed > 20 and humanoid.MoveDirection.Magnitude > 0.1 and now > (character:GetAttribute("GhostAt") or 0) then
				character:SetAttribute("GhostAt", now + 0.09)
				Fx.afterimage(character, Fx.WARM, 0.22, 0.72)
			end
		end
		humanoid.WalkSpeed = speed
		humanoid.JumpHeight = if busy or guarding then 0 else 8.5
		humanoid.UseJumpPower = false

		if not busy then
			if buffered and now < bufferTill then
				local name = buffered
				buffered = nil
				if name == "Attack" then
					attack()
				else
					skill(name)
				end
			elseif holding and not guarding and humanoid.FloorMaterial ~= Enum.Material.Air then
				attack()
			end
		end
	end

	for _, model in rivals:GetChildren() do
		if model:GetAttribute("KO") and not wetted[model] then
			local body = model:FindFirstChild("UpperTorso")
			if body and body.Position.Y < 0.6 then
				wetted[model] = true
				Fx.splash(body.Position, 1.1)
				Sound.play("splash", body.Position)
			end
		end
	end

	local state = { cooldown = {}, ult = (player:GetAttribute("Ult") or 0) / 100, guard = guarding, awake = math.min(1, awakeLeft() / Moves.Awaken.time) }
	for _, list in { Config.Skills, Config.Specials } do
		for _, name in list do
			local left = math.max(0, (cool[name] or 0) - now)
			state.cooldown[name] = { left / cooldown(name), left }
		end
	end
	state.dodge = math.clamp((dodgeReady - now) / Config.DODGE.cooldown, 0, 1)
	Hud.update(dt, state)
	if now - lastRefresh > 0.5 then
		lastRefresh = now
		refreshGuide()
	end
end)

---------------------------------------------------------------- 카메라와 나 사이를 가리는 것은 비쳐 보이게

local covers = {}

-- 선분이 상자를 지나가는지 (상자 기준으로 돌려서 세 방향을 차례로 잘라 본다)
local function crosses(item, half, from, to)
	local a, b = item.CFrame:PointToObjectSpace(from), item.CFrame:PointToObjectSpace(to)
	local low, high = 0, 1
	for _, axis in { "X", "Y", "Z" } do
		local start, delta, size = a[axis], b[axis] - a[axis], half[axis]
		if math.abs(delta) < 1e-4 then
			if math.abs(start) > size then
				return false
			end
		else
			local t1, t2 = (-size - start) / delta, (size - start) / delta
			low, high = math.max(low, math.min(t1, t2)), math.min(high, math.max(t1, t2))
			if low > high then
				return false
			end
		end
	end
	return true
end

task.spawn(function()
	local map = workspace:WaitForChild("Map")
	local lights = map:WaitForChild("Pier"):WaitForChild("Lights")
	local function consider(item)
		if item:IsA("BasePart") and item.Position.Y > 6.5 and math.abs(item.Position.X) < 46 and item.Position.Z < 38 then
			local size = item.Size
			-- 전구 줄과 등불은 카메라 앞에 떠 있기만 해도 눈에 거슬린다
			local lamp = item:IsDescendantOf(lights)
			local canopy = item:FindFirstChildOfClass("SpecialMesh") ~= nil
			local half = size / 2 + Vector3.one * (if lamp then 4 else 1.6)
			-- 네 번째 값: 카메라 앞에서 비켜 있어도 흐리게 할 부품의 반지름
			table.insert(covers, { item, 0, half, if canopy then 6 elseif lamp and size.Magnitude < 6 then 0 else nil })
		end
	end
	-- 맵은 조금씩 나뉘어 도착하니까 나중에 온 것도 넣고, 사라진 것은 뺀다
	for _, name in { "Pier", "Yard" } do
		local group = map:WaitForChild(name)
		group.DescendantAdded:Connect(function(item)
			task.defer(consider, item)
		end)
		group.DescendantRemoving:Connect(function(item)
			for i = #covers, 1, -1 do
				if covers[i][1] == item then
					table.remove(covers, i)
					break
				end
			end
		end)
		for _, item in group:GetDescendants() do
			consider(item)
		end
	end
	while true do
		task.wait(0.05)
		if root and root.Parent then
			local from, to = workspace.CurrentCamera.CFrame.Position, root.Position + Vector3.new(0, 1.5, 0)
			local line = to - from
			local length = math.max(line.Magnitude, 0.1)
			local way = line / length
			for _, cover in covers do
				local hide = 0
				local item = cover[1]
				local offset = item.Position - from
				if started and offset.Magnitude < length + 16 then
					if cover[4] then
						local depth = offset:Dot(way)
						local aside = ((offset - way * depth).Magnitude - cover[4]) / (7 + math.max(depth, 0) * 1.2)
						hide = math.clamp((1.35 - aside) / 0.45, 0, 1) * math.clamp((length + 2 - depth) / 5, 0, 1)
					elseif crosses(item, cover[3], from - way, to - way * 2) then
						hide = 0.88
					end
				end
				if hide ~= cover[2] then
					-- 깜빡이지 않게 조금씩 따라간다
					local value = cover[2] + (hide - cover[2]) * 0.45
					cover[2] = if math.abs(hide - value) < 0.03 then hide else value
					item.LocalTransparencyModifier = cover[2]
				end
			end
			for _, model in rivals:GetChildren() do
				local other = model:FindFirstChild("HumanoidRootPart")
				if other and not model:GetAttribute("KO") then
					local offset = other.Position - from
					local close = offset.Magnitude < length - 3 and (offset - way * offset:Dot(way)).Magnitude < 2.2 * model:GetScale()
					if close ~= (model:GetAttribute("Faded") or false) then
						model:SetAttribute("Faded", close)
						for _, item in model:GetDescendants() do
							if item:IsA("BasePart") then
								item.LocalTransparencyModifier = if close then 0.55 else 0
							end
						end
					end
				end
			end
		end
	end
end)

---------------------------------------------------------------- 서버에서 온 소식

local events = {}

events.Act = function(model, clip, options)
	ensure(model)
	Motion.play(model, clip, options)
end
events.Stop = function(model, clip)
	Motion.stop(model, clip)
end

events.Hurt = function(model, damage, direction, attacker, kind, critical)
	local position = chest(model)
	if not position then
		return
	end
	local mine = attacker == character
	if mine and Cinema.mine then
		Hud.cinemaDamage(damage)
	end
	if kind == "chip" then
		-- 용오름과 분신의 잔 피해
		Fx.number(position + Vector3.new(math.random() - 0.5, math.random(), math.random() - 0.5) * 2, tostring(damage), Fx.CREAM, if mine then 24 else 18)
		Fx.flash(model, Color3.new(1, 1, 1), 0.08)
		Fx.impact(position, direction, "light")
		Sound.play("light", position, 0.6)
		if mine then
			Hud.combo()
		end
		return
	end
	local color = if critical then Color3.fromRGB(255, 226, 92) elseif kind == "heavy" then Fx.HOT else Fx.CREAM
	Fx.number(position, tostring(damage) .. (if critical then "!" else ""), color, (if kind == "heavy" then 40 else 27) * (if critical then 1.25 else 1) * (if mine then 1 else 0.75))
	if Cinema.playing then
		return
	end
	if not mine or not current or #current.spec.hits == 0 then
		Fx.impact(position, direction, kind)
		Fx.flash(model, Color3.new(1, 1, 1), 0.12)
		Motion.freeze(model, 0.08, 0.12)
		Sound.play(if kind == "heavy" then "heavy" else "light", position, if mine then 1 else 0.6)
		if mine then
			Hud.combo()
			Fx.shake(0.45)
		end
	end
end

events.KO = function(model, position, attacker, wet, final, boss)
	Motion.play(model, "Air")
	task.delay(0.12, Motion.remove, model)
	local mine = attacker == character
	if wet then
		Fx.number(position + Vector3.new(0, 4, 0), "퐁당 KO!", Fx.AQUA, 44)
		if mine then
			guideDone(4)
		end
	else
		Fx.number(position + Vector3.new(0, 1.5, 0), "KO!", Fx.RED, if boss then 72 else 46)
		if not Cinema.playing then
			Fx.impact(position, Vector3.yAxis, "heavy")
		end
	end
	Sound.play("ko", position)
	if final then
		-- 마지막 한 방은 천천히
		Motion.timeScale = 0.25
		Fx.zoom(-24)
		Fx.shake(0.9)
		Hud.flash(Hud.CREAM, 0.45, 0.6)
		task.delay(0.8, function()
			Motion.timeScale = 1
		end)
	end
	task.delay(if final then 2.6 else 1.7, function()
		for _, item in model:GetDescendants() do
			if item:IsA("BasePart") or item:IsA("Decal") then
				TweenService:Create(item, TweenInfo.new(0.6), { Transparency = 1 }):Play()
			end
		end
	end)
end

events.Struck = function(model, damage, direction, force, kind)
	local position = chest(model)
	if not position then
		return
	end
	local me = model == character
	if kind == "block" then
		Motion.play(model, "BlockHit")
		Fx.impact(position - direction * 1.4, -direction, "block")
		Sound.play("block", position)
		if me then
			Fx.shake(0.3)
			push(direction * force, 0.16, 3)
			task.delay(0.24, function()
				if guarding then
					Motion.play(character, "Block")
				end
			end)
		end
		return
	end
	Fx.impact(position - direction, direction, kind)
	Fx.flash(model, Fx.RED, 0.2)
	Sound.play(if kind == "heavy" then "heavy" else "light", position)
	if not me then
		Motion.play(model, if kind == "heavy" then "HitBody" else "HitA")
		return
	end
	Fx.number(position, "-" .. damage, Fx.RED, 30)
	Hud.hurt(if kind == "heavy" then 0.85 else 0.55)
	Hud.breakCombo()
	Fx.shake(if kind == "heavy" then 0.85 else 0.45)
	Fx.push(direction, 0.5)
	if Cinema.mine then
		return
	end
	current, buffered, diving = nil, nil, false
	guarding = false
	face(-direction)
	if kind == "heavy" then
		fallen = { stage = "air", at = os.clock() }
		stunTill = os.clock() + 0.3
		humanoid:ChangeState(Enum.HumanoidStateType.Freefall)
		root.AssemblyLinearVelocity = Vector3.new(0, 26, 0)
		push(direction * force * 0.8, 0.5, 1.6)
		Motion.play(character, "Air")
	else
		stunTill = os.clock() + 0.26
		push(direction * force, 0.16, 3)
		Motion.play(character, if math.random() < 0.5 then "HitA" else "HitB")
	end
end

events.Parry = function(model, rival)
	Motion.play(model, "Parry")
	local position = chest(model)
	if position then
		local look = model.HumanoidRootPart.CFrame.LookVector
		Fx.impact(position + look * 1.8, look, "block")
		Fx.ring(position - Vector3.new(0, 3, 0), 8, Fx.AQUA, 0.35)
		Fx.number(position + Vector3.new(0, 1.6, 0), "받아쳤다!", Fx.AQUA, 34)
	end
	Sound.play("parry", position)
	if model == character then
		counterTill = os.clock() + 1.1
		finisher(Fx.AQUA)
		Hud.notice((keyName("Attack") or "공격 단추") .. "! 지금 때리면 섬광 반격", Hud.AQUA)
		Hud.flash(Hud.AQUA, 0.22, 0.3)
		Fx.shake(0.5)
		Fx.zoom(-9)
		Motion.freeze(character, 0.1)
		if rival then
			Motion.freeze(rival, 0.12, 0.15)
		end
		task.delay(0.36, function()
			if guarding then
				Motion.play(character, "Block")
			end
		end)
	end
end

events.Perfect = function()
	Sound.play("perfect")
	Hud.flash(Hud.AQUA, 0.3, 0.9)
	Fx.zoom(12)
	if root then
		Fx.number(root.Position + Vector3.new(0, 2, 0), "아슬아슬!", Fx.AQUA, 34)
		Fx.ring(root.Position - Vector3.new(0, 3, 0), 12, Fx.AQUA, 0.5)
	end
	dodgeReady = 0
	local tint = Instance.new("ColorCorrectionEffect")
	tint.Saturation, tint.TintColor = -0.55, Color3.fromRGB(206, 232, 255)
	tint.Parent = game:GetService("Lighting")
	TweenService:Create(tint, TweenInfo.new(0.4, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0, false, 0.8), { Saturation = 0, TintColor = Color3.new(1, 1, 1) }):Play()
	Debris:AddItem(tint, 1.3)
end

events.Alert = function(model, red, time, chained)
	ensure(model)
	model:SetAttribute("Danger", os.clock() + time)
	Fx.alert(model, red, time)
	if not chained then
		Sound.play("warn", chest(model), if red then 1 else 0.6)
	end
end
events.Circle = Fx.circle
events.Lane = Fx.lane

events.Bomb = function(from, to, time, ghostly)
	local bomb = Instance.new("Part")
	bomb.Shape, bomb.Size = Enum.PartType.Ball, Vector3.one * (if ghostly then 2.6 else 1.9)
	bomb.Color, bomb.Material = if ghostly then Color3.fromRGB(120, 236, 212) else Color3.fromRGB(38, 36, 46), if ghostly then Enum.Material.Neon else Enum.Material.Metal
	bomb.Anchored, bomb.CanCollide, bomb.CanQuery, bomb.CanTouch = true, false, false, false
	bomb.Position = from
	bomb.Parent = workspace:FindFirstChild("BrawlEffects")
	local fuse = Instance.new("ParticleEmitter")
	fuse.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	fuse.Color = ColorSequence.new(if ghostly then Fx.AQUA else Fx.HOT)
	fuse.LightEmission, fuse.Rate, fuse.Lifetime, fuse.Speed = 1, 70, NumberRange.new(0.15, 0.35), NumberRange.new(2, 6)
	fuse.Size = NumberSequence.new(0.7, 0)
	fuse.Parent = bomb
	local start = os.clock()
	local connection
	connection = RunService.RenderStepped:Connect(function()
		local alpha = (os.clock() - start) / time
		if alpha >= 1 or not bomb.Parent then
			connection:Disconnect()
			bomb:Destroy()
			return
		end
		bomb.CFrame = CFrame.new(from:Lerp(to, alpha) + Vector3.new(0, math.sin(alpha * math.pi) * 12, 0)) * CFrame.Angles(alpha * 14, alpha * 9, 0)
	end)
end

local function near(position, power)
	if root then
		Fx.shake(power * math.clamp(1.2 - (root.Position - position).Magnitude / 45, 0, 1))
	end
end
events.Boom = function(position, radius)
	Fx.boom(position + Vector3.new(0, 2, 0), radius, Fx.HOT)
	Sound.play("boom", position)
	near(position, 0.8)
end
events.Slam = function(position, radius)
	local floor = Fx.floorBelow(position)
	Fx.ring(floor, radius, Fx.WARM, 0.4)
	Fx.dust(position, 18, 1.5)
	Sound.play("boom", position, 0.7)
	near(position, 0.85)
end
events.Shock = function(position, reach, time)
	-- 바닥을 따라 퍼지는 파도
	local floor = position - Vector3.new(0, 3.1, 0)
	local start = os.clock()
	local pieces = {}
	for i = 1, 26 do
		local piece = Instance.new("Part")
		piece.Anchored, piece.CanCollide, piece.CanQuery, piece.CanTouch, piece.CastShadow = true, false, false, false, false
		piece.Material, piece.Color, piece.Transparency = Enum.Material.Neon, Color3.fromRGB(255, 104, 44), 0.35
		piece.Parent = workspace:FindFirstChild("BrawlEffects")
		pieces[i] = piece
	end
	local connection
	connection = RunService.RenderStepped:Connect(function()
		local alpha = (os.clock() - start) / time
		if alpha >= 1 then
			connection:Disconnect()
			for _, piece in pieces do
				piece:Destroy()
			end
			return
		end
		local radius = 4 + alpha * (reach - 4)
		for i, piece in pieces do
			local angle = i / #pieces * math.pi * 2
			piece.Size = Vector3.new(radius * math.pi * 2 / #pieces * 1.02, 2.2 * (1 - alpha * 0.5), 0.3)
			piece.Transparency = 0.35 + alpha * 0.5
			piece.CFrame = CFrame.new(floor) * CFrame.Angles(0, angle, 0) * CFrame.new(0, 0.6, -radius)
		end
	end)
end
events.Gust = function(model, radius)
	local body = model:FindFirstChild("HumanoidRootPart")
	if body then
		Fx.slash(CFrame.new(body.Position), radius * 0.85, 0, 350, Fx.RED, 0)
		Sound.play("swingBig", body.Position)
	end
end
events.Blink = function(model, from, to)
	for _, position in { from, to } do
		Fx.dust(position, 14, 1.8)
		Fx.light(position, Fx.AQUA, 20, 5, 0.4)
	end
	Fx.flash(model, Fx.AQUA, 0.5)
	Sound.play("dodge", to)
end
events.Splash = function(position, size)
	Fx.splash(position, size)
	Sound.play("splash", position)
end
events.Land = function(position, size)
	Fx.dust(position, 8, size)
	near(position, 0.2 * size)
end
events.Roar = function(model, rage)
	local position = chest(model)
	if position then
		Fx.ring(Fx.floorBelow(position), 18, if rage then Fx.RED else Fx.WARM, 0.7)
		Fx.dust(position, 24, 2)
		near(position, 1)
		Sound.play("boom", position)
		if rage then
			Fx.flash(model, Fx.RED, 1)
			Hud.notice(model:GetAttribute("Label") .. "이 화났다! 더 빨라진다", Hud.CORAL)
		end
	end
end
events.Dizzy = function(model, time)
	model:SetAttribute("DizzyTill", os.clock() + time)
	local head = model:FindFirstChild("Head")
	if head then
		Fx.number(head.Position, "휘청!", Fx.WARM, 32)
		local at = Instance.new("Attachment")
		at.Position = Vector3.new(0, 1.2, 0)
		at.Parent = head
		local stars = Instance.new("ParticleEmitter")
		stars.Texture = "rbxasset://textures/particles/sparkles_main.dds"
		stars.Color, stars.LightEmission = ColorSequence.new(Fx.WARM), 1
		stars.Rate, stars.Lifetime, stars.Speed = 16, NumberRange.new(0.5, 0.8), NumberRange.new(1, 2)
		stars.Size, stars.SpreadAngle = NumberSequence.new(0.8, 0.1), Vector2.new(180, 180)
		stars.Parent = at
		Debris:AddItem(at, time)
	end
end
events.Palm = function(model, origin, direction)
	Fx.palm(origin, direction, Moves.Palm.speed, Moves.Palm.reach)
	Sound.play("palm", origin)
	if model == character then
		Fx.shake(0.5)
		Fx.push(-direction, 0.4)
	end
end

events.Quake = function(model, origin, direction)
	Fx.quake(origin, direction, Moves.Quake.speed, Moves.Quake.reach)
	Sound.play("quake", origin)
	near(origin, 0.95)
	if model == character then
		Fx.push(Vector3.new(0, -1, 0), 0.6)
	end
end

-- 하늘이 잠깐 어두워진다
local function dim(time, color)
	local lighting = game:GetService("Lighting")
	local tint = Instance.new("ColorCorrectionEffect")
	tint.Parent = lighting
	TweenService:Create(tint, TweenInfo.new(0.2), { TintColor = color, Brightness = -0.1, Contrast = 0.12 }):Play()
	TweenService:Create(tint, TweenInfo.new(0.5, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0, false, time), { TintColor = Color3.new(1, 1, 1), Brightness = 0, Contrast = 0 }):Play()
	Debris:AddItem(tint, time + 0.55)
end
events.Twister = function(_, center, time)
	Fx.twister(center, time)
	dim(time, Color3.fromRGB(176, 214, 232))
	for i = 0, math.floor(time / 0.3) do
		task.delay(i * 0.3, near, center, 0.45)
	end
	Sound.play("twister", center)
	task.delay(time * 0.5, Sound.play, "twister", center)
	task.delay(time, function()
		Sound.play("boom", center)
		near(center, 0.95)
	end)
end
events.Storm = function()
	dim(1.5, Color3.fromRGB(132, 142, 196))
end
events.Bolt = function(position)
	Fx.bolt(position)
	Sound.play("thunder", position)
	near(position, 0.7)
end
local CLONE_POSES = { "CrossHit", "KickHit", "UpperHit", "HookHit", "FlyKick", "PalmHit", "SpinHit", "BashHit" }
events.Clones = function(model, targets, spot)
	local color = Color3.fromRGB(255, 104, 168)
	local count = Moves.Clones.count
	dim(1.4, Color3.fromRGB(206, 170, 220))
	for i = 1, count do
		task.delay(0.14 + i * 0.105, function()
			local target = targets[(i - 1) % math.max(1, #targets) + 1]
			local body = target and target.Parent and target:FindFirstChild("HumanoidRootPart")
			local at = if body then body.Position else spot
			local mover = model:FindFirstChild("HumanoidRootPart")
			if not mover then
				return
			end
			at = Vector3.new(at.X, mover.Position.Y, at.Z)
			local angle = i * 2.4 + math.random() * 0.5
			Fx.clone(model, at + Vector3.new(math.cos(angle), 0, math.sin(angle)) * 9.5, at, CLONE_POSES[(i - 1) % #CLONE_POSES + 1], color, 0.1)
			Sound.play("swing", at, 0.7)
		end)
	end
	task.delay(0.3 + count * 0.105 + 0.08, function()
		for _, target in targets do
			local body = target.Parent and target:FindFirstChild("HumanoidRootPart")
			if body then
				Fx.boom(body.Position, 11, color)
				near(body.Position, 0.9)
			end
		end
		if model == character then
			finisher(Color3.fromRGB(255, 214, 236))
		end
		Sound.play("boom", spot)
	end)
end
events.Awake = function(model, time)
	Fx.awaken(model, time)
	Sound.play("awaken", chest(model))
	if model == character then
		Fx.shake(0.95)
		Fx.zoom(14)
		finisher(Fx.WARM)
		Hud.flash(Hud.AMBER, 0.45, 0.5)
	end
end
events.Ult = function(model)
	if model == character then
		current, buffered, diving, guarding = nil, nil, false, false
		if shove then
			shove.Enabled = false
		end
	end
	Cinema.play(model, model == character, function()
		if model == character and humanoid and humanoid.Parent then
			lockTill, stunTill = 0, 0
			humanoid.AutoRotate = true
			refreshGuide()
		end
	end)
end

events.Wave = function(number, title, boss)
	if started then
		Hud.banner(if boss then title else "웨이브 " .. number, if boss then "웨이브 " .. number else title, if boss then Hud.CORAL else Hud.CREAM)
		Sound.play("wave")
	end
end
-- 대장을 이기면 호수 위로 폭죽이 터진다
local function fireworks(count)
	local colors = { Fx.WARM, Fx.HOT, Fx.AQUA, Color3.fromRGB(255, 132, 170), Color3.fromRGB(170, 240, 130) }
	for i = 1, count do
		task.delay((i - 1) * 0.28, function()
			local color = colors[(i - 1) % #colors + 1]
			local look = flatUnit(workspace.CurrentCamera.CFrame.LookVector)
			local side = Vector3.new(-look.Z, 0, look.X)
			local at = Instance.new("Attachment")
			at.Position = workspace.CurrentCamera.CFrame.Position + look * math.random(55, 80) + side * math.random(-34, 34) + Vector3.new(0, math.random(6, 20), 0)
			at.Parent = workspace.Terrain
			local sparks = Instance.new("ParticleEmitter")
			sparks.Texture = "rbxasset://textures/particles/sparkles_main.dds"
			sparks.Color, sparks.LightEmission, sparks.Brightness = ColorSequence.new(Color3.new(1, 1, 1), color), 1, 2.5
			sparks.Size, sparks.Transparency = NumberSequence.new(2.4, 0.3), NumberSequence.new(0, 1)
			sparks.Speed, sparks.Drag, sparks.Acceleration = NumberRange.new(24, 32), 2.4, Vector3.new(0, -9, 0)
			sparks.Lifetime, sparks.SpreadAngle, sparks.Enabled = NumberRange.new(1.1, 1.6), Vector2.new(180, 180), false
			sparks.Parent = at
			sparks:Emit(90)
			Sound.play("boom", nil, 0.28)
			Debris:AddItem(at, 2.2)
		end)
	end
end

events.Clear = function(number)
	if number == 10 then
		Hud.banner("낚시터를 지켜냈다!", "이제부터는 끝없는 도전이야", Hud.AMBER, 2.4)
		fireworks(12)
	elseif number % 5 == 0 then
		Hud.banner("대장을 물리쳤다!", "체력을 조금 되찾았어", Hud.AMBER, 1.8)
		fireworks(6)
	else
		Hud.banner("깔끔하게 이겼다", "체력을 조금 되찾았어", Hud.AMBER, 1.3)
	end
	Sound.play("clear")
	if able() and not fallen then
		Motion.play(character, "Win")
	end
end
events.Defeat = function(number)
	Hud.banner("쓰러졌다", "웨이브 " .. number .. " 부터 다시 도전!", Hud.CORAL, 3)
	Sound.play("fail")
end
events.Offer = function(names)
	holding = false
	setGuard(false)
	Hud.offer(names, function(index)
		-- 숫자 단추로 고르자마자 특별 스킬이 나가지 않게
		safeUi = os.clock() + 0.45
		remote:FireServer("Pick", index)
	end)
end
events.OfferEnd = Hud.closeOffer
events.Fell = function()
	Hud.hurt(0.6)
	Hud.notice("앗, 차가워! 물에 빠지면 체력이 줄어", Hud.AQUA)
	current, diving, fallen, guarding = nil, false, nil, false
	Motion.stop(character)
end
events.Fallen = function(model)
	Motion.remove(model)
end
events.Notice = Hud.notice

remote.OnClientEvent:Connect(function(kind, ...)
	local handler = events[kind]
	if handler then
		handler(...)
	end
end)

---------------------------------------------------------------- 시작

task.spawn(function()
	for _ = 1, 20 do
		local ok = pcall(function()
			for _, kind in { "Health", "Backpack", "EmotesMenu" } do
				StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType[kind], false)
			end
		end)
		if ok then
			break
		end
		task.wait(0.5)
	end
end)

local function layout()
	Hud.layout(KEYS[UserInputService.PreferredInput.Name] or KEYS.KeyboardAndMouse)
	refreshGuide()
end
layout()
workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(layout)
UserInputService:GetPropertyChangedSignal("PreferredInput"):Connect(layout)

player.CameraMaxZoomDistance = 34
player.CameraMinZoomDistance = 20
local camera = workspace.CurrentCamera
local angle = 0
RunService:BindToRenderStep("BrawlTitle", Enum.RenderPriority.Camera.Value, function(dt)
	camera.CameraType = Enum.CameraType.Scriptable
	angle += dt * 0.07
	local eye = Vector3.new(math.sin(angle + 0.5) * 62, 21 + math.sin(angle * 2) * 4, -20 + math.cos(angle + 0.5) * 58)
	camera.CFrame = CFrame.lookAt(eye, Vector3.new(0, 9, 2))
	camera.FieldOfView = 58
end)
Hud.title(function()
	RunService:UnbindFromRenderStep("BrawlTitle")
	camera.CameraType = Enum.CameraType.Custom
	started = true
	controls.Enabled = true
	Hud.show(true)
	refreshGuide()
	remote:FireServer("Ready")
	task.delay(0.8, function()
		player.CameraMinZoomDistance = 9
	end)
end)
