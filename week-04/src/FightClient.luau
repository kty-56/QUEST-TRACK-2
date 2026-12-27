-- 클라이언트: 조작, 격투 동작 재생, 화면 표시와 타격 효과.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Debris = game:GetService("Debris")

local Shared = require(ReplicatedStorage:WaitForChild("FightShared"))
local Poses = require(ReplicatedStorage:WaitForChild("FightPoses"))
local remote = ReplicatedStorage:WaitForChild("FightRemote")

local player = Players.LocalPlayer

local busyUntil = 0
local attackUntil = 0
local cooldownUntil = {}
local holding = false

local function myParts()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return character, humanoid, root
	end
	return nil
end

local function isStunned(character)
	return workspace:GetServerTimeNow() < (character:GetAttribute("StunnedUntil") or 0)
end

---------------------------------------------------------------- 동작 재생

local R6_NAMES = {
	Waist = "RootJoint",
	Neck = "Neck",
	RightShoulder = "Right Shoulder",
	LeftShoulder = "Left Shoulder",
	RightHip = "Right Hip",
	LeftHip = "Left Hip",
}

local playing = {} -- [character] = 지금 재생 중인 동작

-- 예전 관절(Motor6D)과 새 관절(AnimationConstraint)을 둘 다 찾는다
local function findJoints(character)
	local found = {}
	for _, item in character:GetDescendants() do
		if item:IsA("AnimationConstraint") or (item:IsA("Motor6D") and not found[item.Name]) then
			found[item.Name] = item
		end
	end
	return found
end

local function jointRotation(joint)
	if joint:IsA("Motor6D") then
		return joint.C0.Rotation
	end
	local attachment = joint.Attachment0
	return if attachment then attachment.CFrame.Rotation else CFrame.identity
end

local function play(character, poseName)
	local move = Poses[poseName]
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	if not move or not humanoid then
		return
	end

	local joints = findJoints(character)
	local isR6 = humanoid.RigType == Enum.HumanoidRigType.R6
	local used = {} -- [자세에 쓰는 이름] = 실제 관절
	for _, frame in move.frames do
		for name in frame[2] do
			local realName = if isR6 then R6_NAMES[name] else name
			if realName and joints[realName] then
				used[name] = joints[realName]
			end
		end
	end

	playing[character] = { move = move, used = used, start = os.clock(), humanoid = humanoid }
end

local function sample(frames, t, name)
	for i = 2, #frames do
		local before, after = frames[i - 1], frames[i]
		if t <= after[1] then
			local alpha = (t - before[1]) / (after[1] - before[1])
			alpha = 1 - (1 - alpha) * (1 - alpha) -- 빠르게 뻗고 천천히 멈춤
			local from = before[2][name] or CFrame.identity
			return from:Lerp(after[2][name] or CFrame.identity, alpha)
		end
	end
	return frames[#frames][2][name] or CFrame.identity
end

-- 관절의 Transform 은 매 프레임 기본 애니메이션이 덮어쓰므로 물리 계산 직전에 적용한다
RunService.PreSimulation:Connect(function()
	local now = os.clock()
	for character, anim in playing do
		local t = now - anim.start
		local duration = anim.move.duration
		if t >= duration or not character.Parent or anim.humanoid.Health <= 0 then
			playing[character] = nil
			-- 연습 인형은 기본 애니메이션이 없어서 직접 원래 자세로 돌린다
			if not Players:GetPlayerFromCharacter(character) then
				for _, joint in anim.used do
					joint.Transform = CFrame.identity
				end
			end
		else
			local weight = math.clamp(math.min(t / 0.06, (duration - t) / 0.1), 0, 1)
			for name, joint in anim.used do
				local rotation = jointRotation(joint)
				local target = rotation:Inverse() * sample(anim.move.frames, t, name) * rotation
				joint.Transform = joint.Transform:Lerp(target, weight)
			end
		end
	end
end)

---------------------------------------------------------------- 조작

-- 가까운 상대가 있으면 그쪽, 없으면 카메라가 보는 쪽
local function aimDirection(character, root)
	local candidates = {}
	for _, other in Players:GetPlayers() do
		if other.Character and other.Character ~= character then
			table.insert(candidates, other.Character)
		end
	end
	local dummies = workspace:FindFirstChild("FightDummies")
	if dummies then
		for _, dummy in dummies:GetChildren() do
			table.insert(candidates, dummy)
		end
	end

	local best, bestDistance = nil, 12
	for _, target in candidates do
		local targetRoot = target:FindFirstChild("HumanoidRootPart")
		local humanoid = target:FindFirstChildOfClass("Humanoid")
		if targetRoot and humanoid and humanoid.Health > 0 then
			local flat = (targetRoot.Position - root.Position) * Vector3.new(1, 0, 1)
			if flat.Magnitude > 0.5 and flat.Magnitude < bestDistance then
				best, bestDistance = flat.Unit, flat.Magnitude
			end
		end
	end
	if best then
		return best
	end

	local look = workspace.CurrentCamera.CFrame.LookVector * Vector3.new(1, 0, 1)
	return if look.Magnitude > 0.1 then look.Unit else root.CFrame.LookVector
end

local function request(skillName)
	local character, _, root = myParts()
	local now = os.clock()
	if not character or isStunned(character) or now < busyUntil then
		return
	end
	if skillName and now < (cooldownUntil[skillName] or 0) then
		return
	end

	busyUntil = now + 0.15
	local direction = aimDirection(character, root)
	root.CFrame = CFrame.lookAt(root.Position, root.Position + direction)
	remote:FireServer(if skillName then "Skill" else "Attack", direction, skillName)
end

local keys = {}
for _, name in Shared.SkillOrder do
	keys[Enum.KeyCode[Shared.Skills[name].key]] = name
end

UserInputService.InputBegan:Connect(function(input, processed)
	if processed then
		return
	end
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		holding = true
		request(nil)
	elseif keys[input.KeyCode] then
		request(keys[input.KeyCode])
	end
end)

UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		holding = false
	end
end)

---------------------------------------------------------------- 화면

local gui = Instance.new("ScreenGui")
gui.Name = "FightGui"
gui.ResetOnSpawn = false
gui.Parent = player:WaitForChild("PlayerGui")

local function make(class, props, parent)
	local item = Instance.new(class)
	for key, value in props do
		item[key] = value
	end
	item.Parent = parent
	return item
end

local function corner(parent)
	make("UICorner", { CornerRadius = UDim.new(0, 10) }, parent)
end

local healthBack = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -16),
	Size = UDim2.fromOffset(360, 24), BackgroundColor3 = Color3.fromRGB(30, 30, 38),
}, gui)
corner(healthBack)
local healthFill = make("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(90, 200, 100) }, healthBack)
corner(healthFill)
local healthText = make("TextLabel", {
	Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, TextColor3 = Color3.new(1, 1, 1),
	TextStrokeTransparency = 0.4, Font = Enum.Font.GothamBold, TextSize = 15,
}, healthBack)

local bar = make("Frame", {
	AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -48),
	Size = UDim2.fromOffset(360, 72), BackgroundTransparency = 1,
}, gui)
make("UIListLayout", {
	FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8),
	HorizontalAlignment = Enum.HorizontalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder,
}, bar)

local slots = {}

local function addButton(order, title, skillName)
	local button = make("TextButton", {
		LayoutOrder = order, Size = UDim2.fromOffset(84, 72), AutoButtonColor = true,
		BackgroundColor3 = Color3.fromRGB(44, 48, 62), TextColor3 = Color3.new(1, 1, 1),
		Font = Enum.Font.GothamBold, TextSize = 14, Text = title, ClipsDescendants = true,
	}, bar)
	corner(button)
	button.Activated:Connect(function()
		request(skillName)
	end)

	if skillName then
		local shade = make("Frame", {
			AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0, 1), Size = UDim2.fromScale(1, 0),
			BackgroundColor3 = Color3.new(0, 0, 0), BackgroundTransparency = 0.35, BorderSizePixel = 0,
		}, button)
		local timer = make("TextLabel", {
			Size = UDim2.fromScale(1, 0.35), BackgroundTransparency = 1, Text = "",
			TextColor3 = Color3.fromRGB(255, 220, 90), Font = Enum.Font.GothamBlack, TextSize = 18,
		}, button)
		slots[skillName] = { shade = shade, timer = timer }
	end
end

addButton(1, "클릭\n공격", nil)
for i, name in Shared.SkillOrder do
	local spec = Shared.Skills[name]
	addButton(i + 1, spec.key .. "\n" .. spec.label, name)
end

RunService.Heartbeat:Connect(function()
	local now = os.clock()

	for name, slot in slots do
		local left = math.max(0, (cooldownUntil[name] or 0) - now)
		slot.shade.Size = UDim2.fromScale(1, left / Shared.Skills[name].cooldown)
		slot.timer.Text = if left > 0 then string.format("%.1f", left) else ""
	end

	local character, humanoid = myParts()
	if not character then
		healthFill.Size = UDim2.fromScale(0, 1)
		healthText.Text = "쓰러졌어요"
		return
	end

	healthFill.Size = UDim2.fromScale(humanoid.Health / humanoid.MaxHealth, 1)
	healthText.Text = string.format("%d / %d", math.ceil(humanoid.Health), humanoid.MaxHealth)

	-- 공격 중이거나 맞은 직후에는 느려진다
	local stunned = isStunned(character)
	local attacking = now < attackUntil
	humanoid.WalkSpeed = if stunned then 3 elseif attacking then 6 else Shared.WALK_SPEED
	humanoid.AutoRotate = not attacking

	if holding then
		request(nil)
	end
end)

---------------------------------------------------------------- 타격 효과

local function damageNumber(position, damage)
	local anchor = make("Part", {
		Anchored = true, CanCollide = false, CanQuery = false, Transparency = 1,
		Size = Vector3.one, Position = position + Vector3.new(math.random(-10, 10) / 10, 2, 0),
	}, workspace)
	local board = make("BillboardGui", { Size = UDim2.fromOffset(80, 40), AlwaysOnTop = true }, anchor)
	make("TextLabel", {
		Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Text = tostring(damage),
		TextColor3 = Color3.fromRGB(255, 210, 60), TextStrokeTransparency = 0,
		Font = Enum.Font.GothamBlack, TextSize = 20 + damage / 2,
	}, board)
	TweenService:Create(board, TweenInfo.new(0.6), { StudsOffset = Vector3.new(0, 3, 0) }):Play()
	Debris:AddItem(anchor, 0.6)
end

local function shake()
	local _, humanoid = myParts()
	if not humanoid then
		return
	end
	task.spawn(function()
		for _ = 1, 6 do
			humanoid.CameraOffset = Vector3.new(math.random(-3, 3), math.random(-3, 3), 0) / 10
			task.wait(0.02)
		end
		humanoid.CameraOffset = Vector3.zero
	end)
end

local function shockwave(position, radius)
	local ring = make("Part", {
		Anchored = true, CanCollide = false, CanQuery = false, Shape = Enum.PartType.Cylinder,
		Material = Enum.Material.Neon, Color = Color3.fromRGB(255, 170, 70), Transparency = 0.3,
		Size = Vector3.new(0.4, 2, 2),
		CFrame = CFrame.new(position - Vector3.new(0, 2.5, 0)) * CFrame.Angles(0, 0, math.rad(90)),
	}, workspace)
	TweenService:Create(ring, TweenInfo.new(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
		Size = Vector3.new(0.4, radius * 2, radius * 2), Transparency = 1,
	}):Play()
	Debris:AddItem(ring, 0.4)
end

remote.OnClientEvent:Connect(function(kind, a, b, c, d)
	if kind == "Play" then
		play(a, b)
	elseif kind == "Started" then
		local duration, skillName, direction = a, b, c
		local _, _, root = myParts()
		busyUntil = os.clock() + duration
		attackUntil = busyUntil
		if skillName then
			local spec = Shared.Skills[skillName]
			cooldownUntil[skillName] = os.clock() + spec.cooldown
			if spec.dashSpeed and root then
				Shared.push(root, direction * spec.dashSpeed, spec.dashTime)
			end
		end
	elseif kind == "Knockback" then
		local _, _, root = myParts()
		if root then
			Shared.push(root, a, 0.15)
		end
	elseif kind == "Hit" then
		local target, damage, position, attacker = a, b, c, d
		damageNumber(position, damage)
		if target then
			local flash = make("Highlight", {
				FillColor = Color3.new(1, 1, 1), FillTransparency = 0.3, OutlineTransparency = 1,
				DepthMode = Enum.HighlightDepthMode.Occluded,
			}, target)
			Debris:AddItem(flash, 0.1)
		end
		if target == player.Character or attacker == player.Character then
			shake()
		end
	elseif kind == "Shockwave" then
		shockwave(a, b)
	end
end)

-- 다시 태어나면 대기시간을 처음으로
player.CharacterAdded:Connect(function()
	busyUntil, attackUntil, holding = 0, 0, false
	table.clear(cooldownUntil)
end)
