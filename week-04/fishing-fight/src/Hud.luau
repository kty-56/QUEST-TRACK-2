-- 화면(클라이언트): 먹색 바탕에 주홍과 금색, 비스듬히 자른 판으로 통일한다
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local RunService = game:GetService("RunService")

local Config = require(script.Parent.Config)
local Rig = require(script.Parent.Rig)
local Clips = require(script.Parent.Clips)
local Sound = require(script.Parent.Sound)
local Fx = require(script.Parent.Fx)

local Hud = {}
local rgb = Color3.fromRGB
local INK, DEEP, CREAM, DIM = rgb(26, 22, 32), rgb(12, 10, 16), rgb(255, 246, 232), rgb(198, 188, 186)
local AMBER, CORAL, AQUA, GREEN = rgb(255, 190, 72), rgb(240, 66, 48), rgb(98, 212, 236), rgb(120, 222, 140)
local VIOLET, PINK = rgb(158, 104, 255), rgb(255, 104, 168)
Hud.CREAM, Hud.AMBER, Hud.CORAL, Hud.AQUA, Hud.GREEN = CREAM, AMBER, CORAL, AQUA, GREEN
local MID = Vector2.new(0.5, 0.5)

local function font(weight, style)
	return Font.fromName("GothamSSm", Enum.FontWeight[weight or "Bold"], style and Enum.FontStyle[style] or Enum.FontStyle.Normal)
end

local function new(class, props, parent)
	local item = Instance.new(class)
	if item:IsA("GuiObject") then
		item.BorderSizePixel = 0
		if not item:IsA("Frame") and not item:IsA("CanvasGroup") then
			item.BackgroundTransparency = 1
		end
	end
	for key, value in props do
		item[key] = value
	end
	item.Parent = parent
	return item
end

local function round(parent, radius)
	return new("UICorner", { CornerRadius = if radius then UDim.new(0, radius) else UDim.new(0.5, 0) }, parent)
end

local function stroke(parent, color, thickness, transparency)
	return new("UIStroke", { Color = color, Thickness = thickness, Transparency = transparency or 0, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, parent)
end

local function text(props, parent)
	props.TextColor3 = props.TextColor3 or CREAM
	props.FontFace = props.FontFace or font("Bold")
	return new("TextLabel", props, parent)
end

local function outline(label, thickness, transparency)
	return new("UIStroke", { Color = DEEP, Thickness = thickness or 2, Transparency = transparency or 0.35, ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual }, label)
end

local function tween(item, time, goal, style, direction, wait)
	local t = TweenService:Create(item, TweenInfo.new(time, style or Enum.EasingStyle.Quint, direction or Enum.EasingDirection.Out, 0, false, wait or 0), goal)
	t:Play()
	return t
end

---------------------------------------------------------------- 기술 그림: 실제 동작의 한 장면을 작은 사람으로 그린다

local standard = Rig.standard()
local function figure(parent, poseName, color, accent, limb, yaw)
	local view = new("ViewportFrame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Ambient = Color3.new(1, 1, 1), LightColor = Color3.new(0, 0, 0) }, parent)
	local parts = Rig.place(standard, Rig.solve(standard, Clips.Poses[poseName], {}), CFrame.Angles(0, math.rad(yaw or -62), 0))
	local low, high = Vector3.one * 99, Vector3.one * -99
	local function shape(kind, size, cf, tint)
		new("Part", { Shape = kind, Size = size, CFrame = cf, Color = tint, Material = Enum.Material.SmoothPlastic, Anchored = true }, view)
		low, high = low:Min(cf.Position), high:Max(cf.Position)
	end
	local function bone(points, thick, tint)
		for i, point in points do
			shape(Enum.PartType.Ball, Vector3.one * thick, CFrame.new(point), tint)
			local after = points[i + 1]
			if after and (after - point).Magnitude > 0.05 then
				shape(Enum.PartType.Cylinder, Vector3.new((after - point).Magnitude, thick, thick), CFrame.lookAt((point + after) / 2, after) * CFrame.Angles(0, math.pi / 2, 0), tint)
			end
		end
	end
	local function at(name, x, y, z)
		return parts[name]:PointToWorldSpace(Vector3.new(x, y, z))
	end
	local neck, waist = at("UpperTorso", 0, 0.5, 0), at("LowerTorso", 0, 0, 0)
	for _, side in { "Right", "Left" } do
		local sign = if side == "Right" then 1 else -1
		local shoulder, hip = at("UpperTorso", 0.62 * sign, 0.5, 0), at("LowerTorso", 0.36 * sign, -0.1, 0)
		bone({ neck, shoulder, at(side .. "UpperArm", 0, -0.45, 0), at(side .. "Hand", 0, -0.1, 0) }, 0.52, if limb == side .. "Arm" then accent else color)
		bone({ hip, at(side .. "UpperLeg", 0, -0.45, 0), at(side .. "LowerLeg", 0, -0.6, 0), at(side .. "Foot", 0, -0.05, -0.55) }, 0.58, if limb == side .. "Leg" then accent else color)
		shape(Enum.PartType.Ball, Vector3.one * (if limb == side .. "Arm" then 0.95 else 0.7), CFrame.new(at(side .. "Hand", 0, -0.1, 0)), if limb == side .. "Arm" then accent else color)
	end
	bone({ neck, (neck + waist) / 2, waist }, 1.05, color)
	shape(Enum.PartType.Ball, Vector3.one * 1.2, CFrame.new(at("Head", 0, 0.05, 0)), color)
	local center, span = (low + high) / 2, high - low
	local camera = new("Camera", { FieldOfView = 12 }, view)
	local reach = math.max(span.X, span.Y) / 2 + 0.75
	camera.CFrame = CFrame.lookAt(center + Vector3.new(0, 0, -reach / math.tan(math.rad(6))), center)
	view.CurrentCamera = camera
	return view
end

local ICONS = {
	Attack = { "CrossHit", "RightArm" }, Dash = { "DashHit", "RightArm" }, Upper = { "UpperHit", "RightArm" }, Tornado = { "TornadoA", "RightLeg", 180 },
	Rush = { "RushR", "RightArm" }, Grab = { "GrabThrow", "RightArm" }, Palm = { "PalmHit", "RightArm" }, Blink = { "FlyKick", "RightLeg" }, Quake = { "StompLoad", "RightLeg" },
	Twister = { "CastHigh", "RightArm" }, Thunder = { "ThunderUp", "RightArm" }, Clones = { "Seal", "RightArm", 200 }, Awaken = { "Roar", "RightArm", 200 }, Ult = { "UltHold", "RightArm", 200 },
	Dodge = { "RollB", nil }, Guard = { "Block", nil }, Sweep = { "SweepHit", "RightLeg" }, Dive = { "DiveHit", "RightLeg" }, Bash = { "BashHit", "RightArm" }, Counter = { "CounterHit", "RightArm" },
}
local ACCENT = {
	Attack = CORAL, Dive = AMBER, Dodge = CREAM, Sweep = rgb(140, 224, 176), Guard = rgb(150, 172, 255), Bash = rgb(255, 150, 90), Counter = AQUA,
	Dash = CORAL, Upper = AMBER, Tornado = rgb(130, 224, 160), Rush = PINK, Grab = rgb(196, 160, 255), Palm = AQUA, Blink = VIOLET, Quake = rgb(230, 154, 92),
	Twister = AQUA, Thunder = rgb(146, 176, 255), Clones = PINK, Awaken = AMBER, Ult = VIOLET,
}

---------------------------------------------------------------- 비스듬한 판: 그라데이션을 두 번 뚝 끊어서 양옆을 자른다

local function slice(from, to)
	local key = NumberSequenceKeypoint.new
	if from <= 0 then
		return NumberSequence.new({ key(0, 0), key(to, 0), key(to + 0.002, 1), key(1, 1) })
	elseif to >= 1 then
		return NumberSequence.new({ key(0, 1), key(from - 0.002, 1), key(from, 0), key(1, 0) })
	end
	from, to = math.clamp(from, 0.003, 0.996), math.clamp(to, 0.003, 0.997)
	if to <= from + 0.003 then
		return NumberSequence.new(1)
	end
	return NumberSequence.new({ key(0, 1), key(from - 0.0015, 1), key(from, 0), key(to, 0), key(to + 0.0015, 1), key(1, 1) })
end

-- 그라데이션이 지나는 길이는 상자 안을 가로지르는 만큼뿐이다. 그 길이로 잘릴 자리(0~1)를 구한다
local function edgeOf(w, h, tilt)
	local angle = math.rad(tilt)
	local length = math.min(w / math.cos(angle), h / math.sin(angle))
	return 0.5 - (w * math.cos(angle) - h * math.sin(angle)) / 2 / length
end

local function tint(color)
	return if typeof(color) == "ColorSequence" then color else ColorSequence.new(color)
end

local TILT = 14
-- 긴 판은 한 번에 못 자르므로 왼쪽 세모, 가운데, 오른쪽 세모를 이어 붙인다
local function long(parent, w, h, color, props, tilt)
	local cap = h * math.tan(math.rad(tilt))
	local frame = new("Frame", { Size = UDim2.fromOffset(w, h) }, parent)
	for key, value in props or {} do
		frame[key] = value
	end
	local clear = frame.BackgroundTransparency
	frame.BackgroundTransparency = 1
	local white = Color3.new(1, 1, 1)
	local left = new("Frame", { Size = UDim2.new(0, cap, 1, 0), BackgroundColor3 = white, BackgroundTransparency = clear }, frame)
	new("UIGradient", { Rotation = tilt, Transparency = slice(0.5, 1) }, left)
	local lap = if clear == 0 then 0.8 else 0 -- 이음매에 틈이 보이지 않게 살짝 겹친다
	local middle = new("Frame", { Position = UDim2.fromOffset(cap - lap, 0), Size = UDim2.new(0, w - cap * 2 + lap * 2, 1, 0), BackgroundColor3 = white, BackgroundTransparency = clear }, frame)
	local fill = new("UIGradient", {}, middle)
	local right = new("Frame", { Position = UDim2.fromOffset(w - cap, 0), Size = UDim2.new(0, cap, 1, 0), BackgroundColor3 = white, BackgroundTransparency = clear }, frame)
	new("UIGradient", { Rotation = tilt, Transparency = slice(0, 0.5) }, right)
	local now
	local paint = setmetatable({}, {
		__index = function()
			return now
		end,
		__newindex = function(_, _, value)
			now = value
			local keys = value.Keypoints
			left.BackgroundColor3, right.BackgroundColor3, fill.Color = keys[1].Value, keys[#keys].Value, value
		end,
	})
	paint.Color = tint(color)
	return frame, paint, function(value)
		local wide = (w - cap * 2) * value
		middle.Size, right.Position = UDim2.new(0, wide + lap * 2, 1, 0), UDim2.fromOffset(cap + wide, 0)
		frame.Visible = value > 0.002
	end
end

local function para(parent, w, h, color, props, tilt)
	tilt = tilt or TILT
	local f = edgeOf(w, h, tilt)
	if f < 0 then
		return long(parent, w, h, color, props, tilt)
	end
	local frame = new("Frame", { Size = UDim2.fromOffset(w, h), BackgroundColor3 = Color3.new(1, 1, 1) }, parent)
	for key, value in props or {} do
		frame[key] = value
	end
	local gradient = new("UIGradient", { Rotation = tilt, Color = tint(color), Transparency = slice(f, 1 - f) }, frame)
	return frame, gradient
end

-- 테두리가 있는 판
local function plate(parent, w, h, color, border, thick, props, tilt)
	local angle = math.rad(tilt or TILT)
	local frame, edge = para(parent, w, h, border, props, tilt)
	local inner, face = para(frame, w - 2 * thick * (1 / math.cos(angle) + math.tan(angle)), h - thick * 2, color, { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5) }, tilt)
	return frame, inner, face, edge
end

-- 채워지는 판. set(0~1), 거꾸로면 오른쪽에 붙어 줄어든다
local function meter(parent, w, h, color, props, tilt, backwards)
	local frame, gradient, stretch = para(parent, w, h, color, props, tilt)
	local f, last = edgeOf(w, h, tilt or TILT), nil
	return frame, function(value)
		value = math.clamp(value, 0, 1)
		if last and math.abs(last - value) < 0.0015 and value > 0 and value < 1 or last == value then
			return
		end
		last = value
		if stretch then
			stretch(value)
			return
		end
		local wide = (1 - 2 * f) * value
		gradient.Transparency = if backwards then slice(1 - f - wide, 1 - f) else slice(f, f + wide)
	end, gradient
end

-- 한글을 두껍게: 뒤에는 진한 테두리, 앞에는 같은 색 얇은 테두리
local function heavy(parent, props, edge, thick, fat)
	props.FontFace = props.FontFace or font("Heavy")
	-- 글자 크기는 100 까지만 되므로 더 큰 글자는 통째로 키운다
	local grow = props.TextSize / 100
	if grow > 1 then
		props.TextSize = 100
		props.Size = UDim2.new(props.Size.X.Scale / grow, props.Size.X.Offset / grow, props.Size.Y.Scale / grow, props.Size.Y.Offset / grow)
	end
	local back = text(table.clone(props), parent)
	if grow > 1 then
		new("UIScale", { Scale = grow }, back)
	end
	back.TextColor3 = edge or DEEP
	new("UIStroke", { Color = edge or DEEP, Thickness = thick or 3, LineJoinMode = Enum.LineJoinMode.Round, ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual }, back)
	local front = text(table.clone(props), back)
	front.AnchorPoint, front.Position, front.Size, front.Rotation = Vector2.zero, UDim2.new(), UDim2.fromScale(1, 1), 0
	local line = new("UIStroke", { Color = front.TextColor3, Thickness = fat or 1, LineJoinMode = Enum.LineJoinMode.Round, ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual }, front)
	local item = { back = back, front = front, line = line }
	function item.set(value, color)
		if front.Text ~= value then
			back.Text, front.Text = value, value
		end
		if color and front.TextColor3 ~= color then
			front.TextColor3, line.Color = color, color
		end
	end
	function item.gradient(color, rotation)
		front.TextColor3, line.Color = Color3.new(1, 1, 1), Color3.new(1, 1, 1)
		new("UIGradient", { Color = color, Rotation = rotation or 90 }, front)
		new("UIGradient", { Color = color, Rotation = rotation or 90 }, line)
	end
	return item
end

local function keyCap(parent, props)
	local cap = new("Frame", { Size = UDim2.fromOffset(0, 20), AutomaticSize = Enum.AutomaticSize.X, BackgroundColor3 = CREAM }, parent)
	for key, value in props do
		cap[key] = value
	end
	round(cap, 4)
	new("UIPadding", { PaddingLeft = UDim.new(0, 6), PaddingRight = UDim.new(0, 6) }, cap)
	local label = text({ Size = UDim2.new(0, 0, 1, 0), AutomaticSize = Enum.AutomaticSize.X, TextSize = 13, TextColor3 = INK, FontFace = font("Heavy"), Text = "", ZIndex = cap.ZIndex }, cap)
	return cap, label
end

local DARK = ColorSequence.new(rgb(64, 54, 76), rgb(20, 17, 27))
local GOLD = ColorSequence.new(rgb(255, 226, 140), rgb(236, 138, 40))

---------------------------------------------------------------- 큰 틀

local player = Players.LocalPlayer
local gui = new("ScreenGui", { Name = "BrawlHud", ResetOnSpawn = false, IgnoreGuiInset = true, ClipToDeviceSafeArea = false, ZIndexBehavior = Enum.ZIndexBehavior.Sibling, DisplayOrder = 2 }, player:WaitForChild("PlayerGui"))
local play = new("Frame", { Name = "Play", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Visible = false }, gui)
local scales = {}
local function scaled(item)
	table.insert(scales, new("UIScale", {}, item))
	return item
end

-- 가장자리 붉은 빛(맞았을 때, 체력이 적을 때)
local edges = {}
for i, data in { { UDim2.fromScale(0, 0), UDim2.fromScale(0.13, 1), 0 }, { UDim2.fromScale(0.87, 0), UDim2.fromScale(0.13, 1), 180 }, { UDim2.fromScale(0, 0), UDim2.fromScale(1, 0.14), 90 }, { UDim2.fromScale(0, 0.86), UDim2.fromScale(1, 0.14), 270 } } do
	local edge = new("Frame", { Position = data[1], Size = data[2], BackgroundColor3 = CORAL, BackgroundTransparency = 1, ZIndex = 0 }, gui)
	new("UIGradient", { Rotation = data[3], Transparency = NumberSequence.new(0.2, 1) }, edge)
	edges[i] = edge
end
local flash = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(1.4, 1.4), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 1, ZIndex = 20 }, gui)

---------------- 왼쪽 아래: 나
local card = scaled(new("Frame", { Name = "Me", AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 22, 1, -24), Size = UDim2.fromOffset(326, 96), BackgroundTransparency = 1 }, play))
plate(card, 92, 96, DARK, GOLD, 3, { ZIndex = 2 }, 10)
local portrait = new("ImageLabel", { Position = UDim2.fromOffset(4, 3), Size = UDim2.fromOffset(84, 90), ScaleType = Enum.ScaleType.Crop, ZIndex = 3 }, card)
do
	local f = edgeOf(84, 90, 10)
	new("UIGradient", { Rotation = 10, Transparency = slice(f, 1 - f) }, portrait)
end
task.spawn(function()
	local ok, image = pcall(Players.GetUserThumbnailAsync, Players, player.UserId, Enum.ThumbnailType.HeadShot, Enum.ThumbnailSize.Size150x150)
	if ok then
		portrait.Image = image
	end
end)
local nameLabel = heavy(card, { Position = UDim2.fromOffset(100, 8), Size = UDim2.fromOffset(132, 22), TextSize = 17, TextXAlignment = Enum.TextXAlignment.Left, Text = player.DisplayName, TextTruncate = Enum.TextTruncate.AtEnd }, DEEP, 2.5, 0.3)
local koLabel = heavy(card, { Position = UDim2.fromOffset(226, 6), Size = UDim2.fromOffset(98, 24), TextSize = 20, FontFace = font("Heavy", "Italic"), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = AMBER, Text = "0 KO" }, DEEP, 2.5, 0.3)
plate(card, 244, 32, DEEP, CREAM, 2, { Position = UDim2.fromOffset(82, 32) }, 22)
local _, setGhost = meter(card, 236, 24, rgb(255, 236, 214), { Position = UDim2.fromOffset(86, 36), ZIndex = 2 }, 22)
local _, setHealth, healthTint = meter(card, 236, 24, CREAM, { Position = UDim2.fromOffset(86, 36), ZIndex = 3 }, 22)
local HEALTHY, HURTING = ColorSequence.new(rgb(58, 198, 122), rgb(196, 246, 128)), ColorSequence.new(rgb(206, 34, 40), rgb(255, 138, 84))
local healthText = heavy(card, { Position = UDim2.fromOffset(86, 36), Size = UDim2.fromOffset(228, 24), TextSize = 15, ZIndex = 4, Text = "" }, DEEP, 2.2, 0.2)
healthText.front.ZIndex = 4
local awakeBox = new("Frame", { Position = UDim2.fromOffset(78, 69), Size = UDim2.fromOffset(240, 20), BackgroundTransparency = 1, Visible = false }, card)
plate(awakeBox, 196, 14, DEEP, GOLD, 1.5, { Position = UDim2.fromOffset(0, 3) }, 30)
local _, setAwake = meter(awakeBox, 190, 10, GOLD, { Position = UDim2.fromOffset(3, 5), ZIndex = 2 }, 30)
heavy(awakeBox, { Position = UDim2.fromOffset(196, 0), Size = UDim2.fromOffset(48, 20), TextSize = 15, TextColor3 = AMBER, Text = "각성!" }, DEEP, 2.5, 0.3)

---------------- 아래: 기술 카드
local dock = scaled(new("Frame", { Name = "Skills", AnchorPoint = Vector2.new(0.5, 1), BackgroundTransparency = 1 }, play))
local slots = {}
Hud.buttons = {}

local function makeSlot(name, w, h, kind)
	local accent = ACCENT[name]
	local button = new("TextButton", { Name = name, AnchorPoint = MID, Size = UDim2.fromOffset(w - h * 0.12, h), Text = "", AutoButtonColor = false, Selectable = false }, dock)
	local body = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(w, h), BackgroundTransparency = 1 }, button)
	local border = if kind == "special" then ColorSequence.new({ ColorSequenceKeypoint.new(0, rgb(255, 232, 150)), ColorSequenceKeypoint.new(0.5, rgb(240, 150, 48)), ColorSequenceKeypoint.new(1, rgb(255, 226, 140)) }) elseif kind == "ult" then ColorSequence.new({ ColorSequenceKeypoint.new(0, rgb(120, 220, 255)), ColorSequenceKeypoint.new(0.5, VIOLET), ColorSequenceKeypoint.new(1, rgb(255, 150, 90)) }) else ColorSequence.new(accent, accent:Lerp(INK, 0.45))
	local rim = para(body, w, h, border)
	para(body, w - 7, h - 5, ColorSequence.new(INK:Lerp(accent, 0.42), DEEP), { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), ZIndex = 2 })
	local art = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.47), Size = UDim2.fromOffset(h * 0.82, h * 0.82), BackgroundTransparency = 1, ZIndex = 3 }, body)
	local icon = ICONS[name]
	figure(art, icon[1], CREAM, accent, icon[2], icon[3]).ZIndex = 3
	local _, shade = meter(body, w - 7, h - 5, DEEP, { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 0.28, ZIndex = 4 }, nil, true)
	shade(0)
	local glint = para(body, w - 7, h - 5, Color3.new(1, 1, 1), { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 1, ZIndex = 5 })
	local count = heavy(body, { Size = UDim2.fromScale(1, 1), TextSize = h * 0.32, FontFace = font("Heavy", "Italic"), Text = "", ZIndex = 6 }, DEEP, 3, 0.5)
	count.front.ZIndex = 6
	local cap, key = keyCap(body, { AnchorPoint = MID, Position = UDim2.new(0.5, -h * 0.1, 1, 0), ZIndex = 7 })
	local title = heavy(body, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, -h * 0.1, 1, 11), Size = UDim2.fromOffset(110, 17), TextSize = 13, TextColor3 = if kind == "special" then rgb(255, 222, 140) else CREAM, Text = Config.Moves[name] and Config.Moves[name].label or "" }, DEEP, 2.4, 0.2)
	local scale = new("UIScale", {}, button)
	local tag
	if name == "Attack" or name == "Dodge" or name == "Guard" then
		tag = heavy(body, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, -h * 0.08, 1, -4), Size = UDim2.fromOffset(w, 26), TextSize = 23, Text = ({ Attack = "공격", Dodge = "구르기", Guard = "막기" })[name], ZIndex = 6 }, DEEP, 3, 0.5)
		tag.front.ZIndex = 6
	end
	slots[name] = { button = button, body = body, rim = rim, shade = shade, glint = glint, count = count, cap = cap, key = key, title = title, scale = scale, base = 1, art = art, busy = false }
	Hud.buttons[name] = button
	return slots[name]
end

for _, name in Config.Skills do
	makeSlot(name, 78, 84)
end
for _, name in Config.Specials do
	makeSlot(name, 82, 88, "special")
end
local ult = makeSlot("Ult", 142, 118, "ult")
ult.title.back.Position = UDim2.new(0.5, -12, 1, 11)
local ultGlow = new("ImageLabel", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(300, 260), Image = "rbxasset://textures/glow.png", ImageColor3 = VIOLET, ImageTransparency = 1, ZIndex = 0 }, ult.body)
local _, setUlt = meter(ult.body, 135, 113, ColorSequence.new(rgb(96, 60, 220), rgb(255, 120, 170)), { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 0.25, ZIndex = 2 })
makeSlot("Attack", 112, 104)
makeSlot("Dodge", 82, 76)
makeSlot("Guard", 82, 76)

-- 기본 조작 한 줄(키보드·패드), 휴대폰에서는 기술표 단추
local hints = scaled(new("Frame", { Name = "Basics", AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -22, 1, -160), Size = UDim2.fromOffset(420, 24), BackgroundTransparency = 1 }, play))
new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Right, VerticalAlignment = Enum.VerticalAlignment.Center, Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, hints)
local hintKeys = {}
for i, data in { { "Attack", "공격" }, { "Dodge", "구르기" }, { "Guard", "막기" }, { "List", "기술표" } } do
	local _, label = keyCap(hints, { LayoutOrder = i * 2 })
	hintKeys[data[1]] = label
	local word = heavy(hints, { LayoutOrder = i * 2 + 1, Size = UDim2.fromOffset(0, 22), AutomaticSize = Enum.AutomaticSize.X, TextSize = 14, Text = data[2] .. "  " }, DEEP, 2.2, 0.2)
	word.back.AutomaticSize = Enum.AutomaticSize.X
end
local listButton = scaled(new("TextButton", { Name = "ListButton", AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -14, 0, 54), Size = UDim2.fromOffset(104, 44), Text = "", Visible = false }, play))
plate(listButton, 104, 44, DARK, GOLD, 2)
heavy(listButton, { Size = UDim2.fromScale(1, 1), TextSize = 19, Text = "기술표" }, DEEP, 2, 0.3)

---------------- 위: 웨이브와 대장
local top = scaled(new("Frame", { Name = "Wave", AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 12), Size = UDim2.fromOffset(680, 170), BackgroundTransparency = 1 }, play))
plate(top, 224, 42, ColorSequence.new(rgb(196, 40, 34), rgb(110, 14, 26)), GOLD, 2, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0) }, 24)
local waveLabel = heavy(top, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 1), Size = UDim2.fromOffset(300, 40), TextSize = 25, Text = "" }, DEEP, 2.6, 0.7)
local pipRow = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 48), Size = UDim2.fromOffset(600, 12), BackgroundTransparency = 1 }, top)
new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, HorizontalAlignment = Enum.HorizontalAlignment.Center, VerticalAlignment = Enum.VerticalAlignment.Center, Padding = UDim.new(0, 1) }, pipRow)
local pips = {}
local bossBox = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 64), Size = UDim2.fromOffset(640, 66), BackgroundTransparency = 1, Visible = false }, top)
local bossName = heavy(bossBox, { Position = UDim2.fromOffset(16, 0), Size = UDim2.fromOffset(500, 28), TextSize = 23, TextXAlignment = Enum.TextXAlignment.Left, Text = "" }, DEEP, 3, 0.7)
plate(bossBox, 640, 28, DEEP, GOLD, 2, { Position = UDim2.fromOffset(0, 28) }, 28)
local _, setBossGhost = meter(bossBox, 633, 22, rgb(255, 236, 214), { Position = UDim2.fromOffset(3, 31), ZIndex = 2 }, 28)
local _, setBoss = meter(bossBox, 633, 22, ColorSequence.new(rgb(160, 14, 40), rgb(255, 92, 58)), { Position = UDim2.fromOffset(3, 31), ZIndex = 3 }, 28)
local _, setBossPoise = meter(bossBox, 560, 7, GOLD, { Position = UDim2.fromOffset(6, 58), ZIndex = 2 }, 40)

---------------- 처음 온 사람 안내
local guide = scaled(new("Frame", { Name = "Guide", AnchorPoint = Vector2.new(0.5, 0), Size = UDim2.fromOffset(540, 46), BackgroundTransparency = 1, Visible = false }, play))
plate(guide, 540, 46, ColorSequence.new(rgb(44, 37, 54), DEEP), GOLD, 2, {}, 22)
local guideText = text({ Size = UDim2.fromScale(1, 1), TextSize = 19, RichText = true, Text = "", ZIndex = 3 }, guide)

---------------- 오른쪽: 연속 타격
local combo = scaled(new("CanvasGroup", { Name = "Combo", AnchorPoint = Vector2.new(1, 0.5), Size = UDim2.fromOffset(340, 200), BackgroundTransparency = 1, GroupTransparency = 1 }, play))
local rank = heavy(combo, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -26, 0, 58), Size = UDim2.fromOffset(280, 120), TextSize = 100, FontFace = font("Heavy", "Italic"), TextXAlignment = Enum.TextXAlignment.Right, Rotation = -5, Text = "" }, DEEP, 6, 2)
local rankScale = new("UIScale", {}, rank.back)
local comboText = heavy(combo, { AnchorPoint = Vector2.new(1, 0.5), Position = UDim2.new(1, -22, 0, 138), Size = UDim2.fromOffset(300, 56), TextSize = 46, FontFace = font("Heavy", "Italic"), TextXAlignment = Enum.TextXAlignment.Right, Text = "" }, DEEP, 4, 1)
local comboScale = new("UIScale", {}, comboText.back)
para(combo, 210, 12, DEEP, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -18, 0, 172), BackgroundTransparency = 0.3 }, 34)
local _, setComboLine = meter(combo, 204, 8, GOLD, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -21, 0, 174), ZIndex = 2 }, 34)

---------------- 왼쪽: 방금 쓴 기술 이름
local callout = scaled(new("CanvasGroup", { Name = "Callout", AnchorPoint = Vector2.new(0, 1), Size = UDim2.fromOffset(430, 74), BackgroundTransparency = 1, GroupTransparency = 1 }, play))
local calloutBand, calloutTint = para(callout, 360, 48, CORAL, { Position = UDim2.fromOffset(-20, 14) }, 24)
local calloutText = heavy(callout, { Position = UDim2.fromOffset(26, 8), Size = UDim2.fromOffset(390, 60), TextSize = 36, TextXAlignment = Enum.TextXAlignment.Left, Text = "" }, DEEP, 4, 1.2)

---------------- 가운데 큰 글자
local banner = scaled(new("CanvasGroup", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.3), Size = UDim2.fromOffset(1300, 210), BackgroundTransparency = 1, GroupTransparency = 1, ZIndex = 6 }, gui))
local bannerBand = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, banner)
local _, bannerEdge = para(bannerBand, 1120, 128, AMBER, { AnchorPoint = MID, Position = UDim2.new(0.5, 12, 0, 82) }, 24)
para(bannerBand, 1120, 114, ColorSequence.new({ ColorSequenceKeypoint.new(0, DEEP), ColorSequenceKeypoint.new(0.5, rgb(52, 34, 50)), ColorSequenceKeypoint.new(1, DEEP) }), { AnchorPoint = MID, Position = UDim2.new(0.5, 0, 0, 82) }, 24)
local bannerTitle = heavy(banner, { Position = UDim2.fromOffset(0, 26), Size = UDim2.new(1, 0, 0, 110), TextSize = 84, Text = "" }, DEEP, 7, 2.6)
local bannerTag, bannerTagTint = para(banner, 460, 42, CORAL, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 60, 0, 138) }, 24)
local bannerSub = heavy(banner, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 60, 0, 138), Size = UDim2.fromOffset(460, 42), TextSize = 23, Text = "" }, DEEP, 2.6, 0.5)

local notice = scaled(new("CanvasGroup", { AnchorPoint = MID, Size = UDim2.fromOffset(660, 48), BackgroundTransparency = 1, GroupTransparency = 1 }, play))
para(notice, 620, 40, ColorSequence.new(rgb(44, 37, 54), DEEP), { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 0.12 }, 24)
local noticeText = heavy(notice, { Size = UDim2.fromScale(1, 1), TextSize = 21, Text = "" }, DEEP, 2.4, 0.4)

---------------------------------------------------------------- 보여 주는 함수

local bannerMark = 0
function Hud.banner(title, sub, color, hold)
	bannerMark += 1
	local mark = bannerMark
	bannerTitle.set(title, color or CREAM)
	bannerSub.set(sub or "")
	bannerEdge.Color = tint(if color == nil or color == CREAM then AMBER else color)
	bannerTag.Visible = sub ~= nil and sub ~= ""
	bannerTagTint.Color = ColorSequence.new(rgb(206, 42, 36), rgb(120, 16, 30))
	bannerBand.Position = UDim2.new(0.5, -900, 0.5, 0)
	bannerTitle.back.Position = UDim2.fromOffset(420, 26)
	bannerTag.Position, bannerSub.back.Position = UDim2.new(0.5, 600, 0, 138), UDim2.new(0.5, 600, 0, 138)
	banner.GroupTransparency = 0
	tween(bannerBand, 0.3, { Position = UDim2.fromScale(0.5, 0.5) }, Enum.EasingStyle.Quart)
	tween(bannerTitle.back, 0.34, { Position = UDim2.fromOffset(0, 26) }, Enum.EasingStyle.Back)
	for _, item in { bannerTag, bannerSub.back } do
		tween(item, 0.3, { Position = UDim2.new(0.5, 60, 0, 138) }, Enum.EasingStyle.Quart, nil, 0.12)
	end
	task.delay(hold or 1.7, function()
		if mark == bannerMark then
			tween(bannerBand, 0.28, { Position = UDim2.new(0.5, 1100, 0.5, 0) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
			tween(bannerTitle.back, 0.24, { Position = UDim2.fromOffset(700, 26) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
			tween(banner, 0.28, { GroupTransparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
		end
	end)
end

local noticeMark = 0
function Hud.notice(message, color)
	noticeMark += 1
	local mark = noticeMark
	noticeText.set(message, color or CREAM)
	notice.GroupTransparency = 0
	task.delay(1.7, function()
		if mark == noticeMark then
			tween(notice, 0.3, { GroupTransparency = 1 })
		end
	end)
end

function Hud.clearNotice()
	noticeMark += 1
	tween(notice, 0.15, { GroupTransparency = 1 })
end

function Hud.flash(color, strength, time)
	flash.BackgroundColor3, flash.BackgroundTransparency = color, 1 - strength
	tween(flash, time, { BackgroundTransparency = 1 }, Enum.EasingStyle.Quad)
end

local hurtGlow = 0
function Hud.hurt(amount)
	hurtGlow = math.max(hurtGlow, amount)
end

local calloutMark = 0
function Hud.moveName(name)
	local spec = Config.Moves[name]
	local label = spec and spec.label or ({ Bash = "철산고", Counter = "섬광 반격", Sweep = "바닥 쓸기", Dive = "공중 내려찍기" })[name]
	if not label then
		return
	end
	calloutMark += 1
	local mark = calloutMark
	calloutText.set(label)
	calloutTint.Color = ColorSequence.new(ACCENT[name] or CORAL, (ACCENT[name] or CORAL):Lerp(DEEP, 0.75))
	calloutBand.Position, calloutText.back.Position = UDim2.fromOffset(-340, 14), UDim2.fromOffset(-120, 8)
	callout.GroupTransparency = 0
	tween(calloutBand, 0.18, { Position = UDim2.fromOffset(-20, 14) }, Enum.EasingStyle.Quart)
	tween(calloutText.back, 0.22, { Position = UDim2.fromOffset(26, 8) }, Enum.EasingStyle.Back)
	task.delay(0.95, function()
		if mark == calloutMark then
			tween(callout, 0.25, { GroupTransparency = 1 })
		end
	end)
end

local comboCount, comboUntil = 0, 0
local RANKS = { { 45, "SSS", rgb(255, 92, 220) }, { 32, "SS", VIOLET }, { 22, "S", CORAL }, { 14, "A", rgb(255, 140, 60) }, { 8, "B", AMBER }, { 4, "C", AQUA } }
function Hud.combo()
	local now = os.clock()
	comboCount = if now < comboUntil then comboCount + 1 else 1
	comboUntil = now + 2.4
	if comboCount >= 2 then
		comboText.set(comboCount .. " 연타")
		combo.GroupTransparency = 0
		comboScale.Scale = 1.22
		tween(comboScale, 0.16, { Scale = 1 }, Enum.EasingStyle.Quad)
		local letter, color = "", CREAM
		for _, data in RANKS do
			if comboCount >= data[1] then
				letter, color = data[2], data[3]
				break
			end
		end
		if rank.front.Text ~= letter then
			rank.set(letter, color)
			rankScale.Scale = 1.7
			tween(rankScale, 0.24, { Scale = 1 }, Enum.EasingStyle.Back)
		end
	end
	return comboCount
end
function Hud.breakCombo()
	comboUntil = 0
end

function Hud.setGuide(message)
	guide.Visible = message ~= nil
	if message then
		guideText.Text = message
	end
end

local pipTotal = -1
local function drawPips(total, left)
	if total ~= pipTotal then
		pipTotal = total
		for _, pip in pips do
			pip.frame:Destroy()
		end
		pips = {}
		for i = 1, total do
			local frame, gradient = para(pipRow, 24, 10, AMBER, {}, 38)
			pips[i] = { frame = frame, gradient = gradient }
		end
	end
	for i, pip in pips do
		local gone = i > left
		if pip.gone ~= gone then
			pip.gone = gone
			pip.gradient.Color = if gone then ColorSequence.new(rgb(74, 66, 80)) else GOLD
			pip.frame.BackgroundTransparency = if gone then 0.45 else 0
		end
	end
end

---------------------------------------------------------------- 상대 머리 위 체력과 화면 밖 화살표

local bars = {}
local function rivalBar(model)
	local head = model:FindFirstChild("Head")
	if not head then
		return nil
	end
	local box = new("Frame", { Size = UDim2.fromOffset(120, 36), BackgroundTransparency = 1 }, nil)
	heavy(box, { Size = UDim2.new(1, 0, 0, 18), TextSize = 14, Text = model:GetAttribute("Label") or "" }, DEEP, 2.4, 0.2)
	plate(box, 120, 13, DEEP, rgb(214, 196, 178), 1.2, { Position = UDim2.fromOffset(0, 19) }, 34)
	local _, setTrail = meter(box, 115, 9, CREAM, { Position = UDim2.fromOffset(2, 21), ZIndex = 2 }, 34)
	local _, set = meter(box, 115, 9, ColorSequence.new(rgb(196, 26, 40), rgb(255, 104, 66)), { Position = UDim2.fromOffset(2, 21), ZIndex = 3 }, 34)
	local setPoise
	if model:GetAttribute("Poise") then
		_, setPoise = meter(box, 100, 5, GOLD, { Position = UDim2.fromOffset(4, 32), ZIndex = 2 }, 40)
	end
	Fx.pin(box, head, Vector3.new(0, 1.9 * model:GetScale(), 0))
	return { gui = box, set = set, setTrail = setTrail, setPoise = setPoise, shown = 1 }
end

local arrows = {}
local function arrow(index)
	if not arrows[index] then
		-- 뾰족한 쪽이 상대를 가리킨다
		local mark = new("Frame", { AnchorPoint = MID, Size = UDim2.fromOffset(38, 38), BackgroundTransparency = 1 }, play)
		local parts = {}
		for i, data in { { -10, 22, DEEP }, { -10, 16, CORAL }, { 1, 22, DEEP }, { 1, 16, AMBER } } do
			parts[i] = new("Frame", { AnchorPoint = MID, Position = UDim2.new(0.5, 0, 0.5, data[1]), Size = UDim2.fromOffset(data[2], data[2]), Rotation = 45, BackgroundColor3 = data[3] }, mark)
			round(parts[i], 3)
		end
		arrows[index] = { frame = mark, parts = parts, scale = new("UIScale", {}, mark) }
	end
	return arrows[index]
end

local function approach(current, goal, dt, speed)
	return current + (goal - current) * math.min(1, dt * speed)
end

local health, ghost, bossShown, wasFull = 1, 1, 1, false
-- state = { cooldown = { [이름] = { 남은 비율, 남은 초 } }, ult = 0~1, dodge = 0~1, guard = 참/거짓, awake = 0~1 }
function Hud.update(dt, state)
	local now = os.clock()
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local ratio = if humanoid then math.clamp(humanoid.Health / math.max(1, humanoid.MaxHealth), 0, 1) else 0
	health = approach(health, ratio, dt, 18)
	ghost = if ratio > ghost then ratio else approach(ghost, ratio, dt, 3.2)
	setHealth(health)
	setGhost(ghost)
	local mood = if ratio > 0.35 then HEALTHY else HURTING
	if healthTint.Color ~= mood then
		healthTint.Color = mood
	end
	healthText.set(if humanoid then string.format("%d / %d", math.ceil(humanoid.Health), humanoid.MaxHealth) else "")
	koLabel.set((player:GetAttribute("KOs") or 0) .. " KO")
	awakeBox.Visible = state.awake > 0
	setAwake(state.awake)

	hurtGlow = math.max(0, hurtGlow - dt * 1.9)
	local low = if ratio < 0.35 and ratio > 0 then 0.2 + math.sin(now * 5) * 0.12 else 0
	for _, edge in edges do
		edge.BackgroundTransparency = 1 - math.clamp(math.max(hurtGlow, low), 0, 0.7)
	end

	for name, data in state.cooldown do
		local slot = slots[name]
		slot.shade(data[1])
		slot.count.set(if data[2] > 0.05 then (if data[2] < 1 then string.format("%.1f", data[2]) else tostring(math.ceil(data[2]))) else "")
		local busy = data[2] > 0
		if slot.busy and not busy then
			-- 다시 쓸 수 있게 되면 반짝
			slot.glint.BackgroundTransparency = 0.1
			tween(slot.glint, 0.4, { BackgroundTransparency = 1 }, Enum.EasingStyle.Quad)
			slot.scale.Scale = slot.base * 1.12
			tween(slot.scale, 0.25, { Scale = slot.base }, Enum.EasingStyle.Back)
		end
		if slot.busy ~= busy then
			slot.busy = busy
			slot.rim.BackgroundTransparency = if busy then 0.55 else 0
		end
	end
	local full = state.ult >= 1
	setUlt(state.ult)
	ult.count.set(if full then "" else math.floor(state.ult * 100) .. "%")
	ult.scale.Scale = ult.base * (if full then 1.05 + math.sin(now * 6) * 0.04 else 1)
	ultGlow.ImageTransparency = if full then 0.25 + math.sin(now * 6) * 0.15 else 1
	if full and not wasFull then
		ult.glint.BackgroundTransparency = 0
		tween(ult.glint, 0.6, { BackgroundTransparency = 1 }, Enum.EasingStyle.Quad)
	end
	wasFull = full
	slots.Dodge.shade(state.dodge)
	slots.Guard.rim.BackgroundTransparency = if state.guard then 0 else 0.5

	local left = comboUntil - now
	setComboLine(math.clamp(left / 2.4, 0, 1))
	if left <= 0 and combo.GroupTransparency < 1 then
		combo.GroupTransparency = math.min(1, combo.GroupTransparency + dt * 4)
	end

	-- 상대 표시
	local camera = workspace.CurrentCamera
	local size = camera.ViewportSize
	local folder = workspace:FindFirstChild("Rivals")
	local boss
	local used = 0
	for model, bar in bars do
		if not model.Parent or model:GetAttribute("KO") then
			bar.gui:Destroy()
			bars[model] = nil
		end
	end
	for _, model in folder and folder:GetChildren() or {} do
		local root = model:FindFirstChild("HumanoidRootPart")
		if not root or model:GetAttribute("KO") then
			continue
		end
		local value = math.clamp((model:GetAttribute("Health") or 0) / (model:GetAttribute("MaxHealth") or 1), 0, 1)
		if model:GetAttribute("Boss") then
			boss = model
			bossShown = if value > bossShown then value else approach(bossShown, value, dt, 3)
			setBoss(value)
			setBossGhost(bossShown)
			setBossPoise(model:GetAttribute("Poise") or 1)
			bossName.set(model:GetAttribute("Label") .. (if model:GetAttribute("Rage") then "  화났다!" else ""), if model:GetAttribute("Rage") then rgb(255, 120, 90) else CREAM)
		else
			local bar = bars[model]
			if not bar then
				bar = rivalBar(model)
				bars[model] = bar
			end
			if bar then
				bar.shown = approach(bar.shown, value, dt, 4)
				bar.set(value)
				bar.setTrail(bar.shown)
				if bar.setPoise then
					bar.setPoise(model:GetAttribute("Poise") or 1)
				end
			end
		end
		local point, visible = camera:WorldToViewportPoint(root.Position)
		if not visible and used < 6 then
			used += 1
			local mark = arrow(used)
			local way = Vector2.new(point.X - size.X / 2, point.Y - size.Y / 2) * (if point.Z < 0 then -1 else 1)
			way = if way.Magnitude > 1 then way.Unit else Vector2.new(0, 1)
			if point.Z < 0 then
				way = Vector2.new(way.X, math.abs(way.Y)).Unit
			end
			mark.frame.Position = UDim2.fromOffset(size.X / 2 + way.X * size.X * 0.42, size.Y / 2 + way.Y * size.Y * 0.28)
			mark.frame.Rotation = math.deg(math.atan2(way.Y, way.X)) + 90
			local danger = (model:GetAttribute("Danger") or 0) > now
			mark.scale.Scale = if danger then 1.25 + math.sin(now * 20) * 0.12 else 0.8
			for _, piece in mark.parts do
				piece.BackgroundTransparency = if danger then 0 else 0.3
			end
			mark.frame.Visible = true
		end
	end
	for i = used + 1, #arrows do
		arrows[i].frame.Visible = false
	end
	bossBox.Visible = boss ~= nil
	guide.Position = UDim2.new(0.5, 0, 0, (if boss then 150 else 84) * top.UIScale.Scale)
	if not boss then
		bossShown = 1
	end
	local shared = game.ReplicatedStorage
	local wave = shared:GetAttribute("Wave")
	waveLabel.set(if wave then "웨이브 " .. wave else "")
	drawPips(math.min(20, shared:GetAttribute("Total") or 0), shared:GetAttribute("Left") or 0)
end

function Hud.pulse(name)
	local slot = slots[name]
	if slot and name ~= "Ult" then
		slot.scale.Scale = slot.base * 0.84
		tween(slot.scale, 0.2, { Scale = slot.base }, Enum.EasingStyle.Back)
	end
end

---------------------------------------------------------------- 특별 스킬 컷인: 화면을 가로지르는 띠에 내 얼굴이 지나간다

function Hud.cutIn(name, character)
	local size = workspace.CurrentCamera.ViewportSize
	local accent = ACCENT[name]
	local h = size.Y * 0.24
	local holder = new("CanvasGroup", { Name = "CutIn", Position = UDim2.new(1.2, 0, 0.13, 0), Size = UDim2.fromOffset(size.X, h * 1.2), BackgroundTransparency = 1, ZIndex = 5 }, gui)
	para(holder, size.X * 1.2, h * 1.08, ColorSequence.new({ ColorSequenceKeypoint.new(0, CREAM), ColorSequenceKeypoint.new(0.4, accent), ColorSequenceKeypoint.new(1, CREAM) }), { AnchorPoint = MID, Position = UDim2.new(0.5, 0, 0, h * 0.58) }, 20)
	para(holder, size.X * 1.2, h, ColorSequence.new({ ColorSequenceKeypoint.new(0, DEEP), ColorSequenceKeypoint.new(0.45, accent:Lerp(DEEP, 0.45)), ColorSequenceKeypoint.new(1, DEEP) }), { AnchorPoint = MID, Position = UDim2.new(0.5, 0, 0, h * 0.58) }, 20)
	for i = 1, 16 do
		local line = new("Frame", { Position = UDim2.new(math.random() * 1.4, 0, 0, h * (0.1 + math.random() * 0.94)), Size = UDim2.fromOffset(size.X * (0.1 + math.random() * 0.22), 1 + math.random() * 3), BackgroundColor3 = if i % 3 == 0 then CREAM else accent, BackgroundTransparency = 0.35 }, holder)
		new("UIGradient", { Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0), NumberSequenceKeypoint.new(1, 1) }) }, line)
		tween(line, 0.8, { Position = line.Position - UDim2.fromScale(1.1, 0) }, Enum.EasingStyle.Linear)
	end
	local view = new("ViewportFrame", { Position = UDim2.fromOffset(size.X * 0.06, -h * 0.02), Size = UDim2.fromOffset(h * 2.3, h * 1.2), Ambient = rgb(170, 160, 180), LightColor = rgb(255, 240, 220), LightDirection = Vector3.new(0.6, -0.8, 1), ZIndex = 3 }, holder)
	local world = new("WorldModel", {}, view)
	local puppet = Fx.puppet(character, world)
	if puppet then
		puppet.pose(ICONS[name][1], CFrame.identity)
	end
	local camera = new("Camera", { FieldOfView = 26, CFrame = CFrame.lookAt(Vector3.new(-3.4, 0.7, -8.4), Vector3.new(0.2, 1.15, 0)) }, view)
	view.CurrentCamera = camera
	local tag = para(holder, 132, 28, CORAL, { Position = UDim2.fromOffset(size.X * 0.47, h * 0.2), ZIndex = 4 }, 22)
	heavy(tag, { Size = UDim2.fromScale(1, 1), TextSize = 17, Text = "특별 스킬", ZIndex = 5 }, DEEP, 2, 0.3)
	local title = heavy(holder, { Position = UDim2.fromOffset(size.X * 0.46, h * 0.32), Size = UDim2.fromOffset(size.X * 0.5, h * 0.68), TextSize = h * 0.58, TextXAlignment = Enum.TextXAlignment.Left, Text = Config.Moves[name].label, ZIndex = 4 }, DEEP, h * 0.03, h * 0.014)
	title.gradient(ColorSequence.new(CREAM, accent:Lerp(CREAM, 0.25)))
	tween(holder, 0.16, { Position = UDim2.fromScale(0, 0.13) }, Enum.EasingStyle.Quart)
	tween(camera, 0.9, { CFrame = CFrame.lookAt(Vector3.new(-2.4, 0.9, -7.6), Vector3.new(0.1, 1.2, 0)) }, Enum.EasingStyle.Quad)
	tween(title.back, 0.8, { Position = UDim2.fromOffset(size.X * 0.43, h * 0.32) }, Enum.EasingStyle.Quad)
	task.delay(0.72, function()
		tween(holder, 0.18, { Position = UDim2.fromScale(-1.2, 0.13) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
		task.wait(0.2)
		holder:Destroy()
	end)
end

---------------------------------------------------------------- 필살기 장면의 글자와 위아래 검은 띠

local cine = new("Frame", { Name = "Cinema", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Visible = false, ZIndex = 12 }, gui)
local barTop = new("Frame", { Position = UDim2.fromScale(-0.2, 0), Size = UDim2.fromScale(1.4, 0), BackgroundColor3 = Color3.new(0, 0, 0) }, cine)
local barLow = new("Frame", { AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(-0.2, 1), Size = UDim2.fromScale(1.4, 0), BackgroundColor3 = Color3.new(0, 0, 0) }, cine)
-- 휴대폰의 안전 영역 바깥까지 덮는다
new("Frame", { AnchorPoint = Vector2.new(0, 1), Size = UDim2.new(1, 0, 0, 90), BackgroundColor3 = Color3.new(0, 0, 0) }, barTop)
new("Frame", { Position = UDim2.fromScale(0, 1), Size = UDim2.new(1, 0, 0, 90), BackgroundColor3 = Color3.new(0, 0, 0) }, barLow)
local cineBox = scaled(new("CanvasGroup", { AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0.04, 0.84), Size = UDim2.fromOffset(860, 220), BackgroundTransparency = 1, GroupTransparency = 1 }, cine))
para(cineBox, 150, 34, ColorSequence.new(CORAL, rgb(130, 16, 40)), { Position = UDim2.fromOffset(10, 14) }, 22)
heavy(cineBox, { Position = UDim2.fromOffset(10, 14), Size = UDim2.fromOffset(150, 34), TextSize = 21, Text = "필살기" }, DEEP, 2.4, 0.5)
local COSMIC = ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.new(1, 1, 1)), ColorSequenceKeypoint.new(0.45, rgb(214, 190, 255)), ColorSequenceKeypoint.new(1, rgb(255, 150, 96)) })
local cineTitle = heavy(cineBox, { Position = UDim2.fromOffset(6, 48), Size = UDim2.fromOffset(850, 150), TextSize = 122, TextXAlignment = Enum.TextXAlignment.Left, Text = Config.Moves.Ult.label }, rgb(48, 16, 96), 9, 4)
cineTitle.gradient(COSMIC)
local tally = scaled(new("CanvasGroup", { AnchorPoint = Vector2.new(1, 1), Position = UDim2.fromScale(0.965, 0.85), Size = UDim2.fromOffset(700, 200), BackgroundTransparency = 1, GroupTransparency = 1 }, cine))
heavy(tally, { Position = UDim2.fromOffset(0, 12), Size = UDim2.new(1, -20, 0, 40), TextSize = 28, TextXAlignment = Enum.TextXAlignment.Right, Text = "총 피해" }, DEEP, 3, 0.6)
local tallyText = heavy(tally, { Position = UDim2.fromOffset(0, 50), Size = UDim2.new(1, -20, 0, 130), TextSize = 118, FontFace = font("Heavy", "Italic"), TextXAlignment = Enum.TextXAlignment.Right, Text = "0" }, rgb(80, 20, 30), 8, 3)
tallyText.gradient(ColorSequence.new(rgb(255, 252, 236), rgb(255, 168, 72)))

local filming, total = false, 0
function Hud.cinema(on)
	filming = on
	if on then
		if Hud.listOpen() then
			Hud.toggleList()
		end
		total = 0
		play.Visible, banner.Visible, cine.Visible = false, false, true
		tween(barTop, 0.3, { Size = UDim2.fromScale(1.4, 0.11) })
		tween(barLow, 0.3, { Size = UDim2.fromScale(1.4, 0.11) })
		cineBox.Position, cineBox.GroupTransparency, tally.GroupTransparency = UDim2.fromScale(-0.4, 0.84), 0, 1
		tween(cineBox, 0.4, { Position = UDim2.fromScale(0.04, 0.84) }, Enum.EasingStyle.Quart, nil, 0.25)
		task.delay(1.45, function()
			tween(cineBox, 0.2, { GroupTransparency = 1 })
		end)
	else
		tween(barTop, 0.3, { Size = UDim2.fromScale(1.4, 0) })
		tween(barLow, 0.3, { Size = UDim2.fromScale(1.4, 0) })
		tween(tally, 0.2, { GroupTransparency = 1 })
		play.Visible, banner.Visible = true, true
		task.delay(0.35, function()
			cine.Visible = filming
		end)
	end
end
function Hud.cinemaHit() end
function Hud.cinemaDamage(amount)
	total += amount
end
function Hud.cinemaEnd()
	if total <= 0 then
		return
	end
	tally.GroupTransparency = 0
	task.spawn(function()
		local start = os.clock()
		while os.clock() - start < 0.45 do
			tallyText.set(tostring(math.floor(total * (os.clock() - start) / 0.45)))
			task.wait()
		end
		tallyText.set(tostring(total))
	end)
end

---------------------------------------------------------------- 배치: 키보드 / 휴대폰

local keyNames = {}
Hud.touch = false
function Hud.layout(names)
	keyNames = names or keyNames
	local size = workspace.CurrentCamera.ViewportSize
	local touch = UserInputService.PreferredInput == Enum.PreferredInput.Touch
	Hud.touch = touch
	local factor = math.clamp(math.min(size.Y / 780, size.X / 1380), if touch then 0.6 else 0.48, 1.3)
	for _, scale in scales do
		scale.Scale = factor
	end
	hints.Visible, listButton.Visible = not touch, touch
	for _, name in { "Attack", "Dodge", "Guard" } do
		slots[name].button.Visible = touch
	end
	for name, slot in slots do
		slot.cap.Visible = not touch and keyNames[name] ~= nil and keyNames[name] ~= ""
		slot.key.Text = keyNames[name] or ""
		slot.title.back.Visible = not touch
		slot.base = 1
		slot.scale.Scale = 1
	end
	for name, label in hintKeys do
		label.Text = keyNames[name] or ""
	end
	local function put(name, x, y)
		slots[name].button.Position = UDim2.fromOffset(x, y)
	end
	if touch then
		-- 오른손 엄지 둘레로 펼친다. 점프 단추 자리(맨 오른쪽 아래)는 비워 둔다
		local s = math.clamp(size.Y / 390, 0.85, 1.5)
		dock.UIScale.Scale = s * 0.64
		dock.AnchorPoint, dock.Position, dock.Size = Vector2.new(1, 1), UDim2.new(1, -6, 1, -6), UDim2.fromOffset(660, 480)
		local spots = {
			Attack = { 432, 392 }, Dodge = { 322, 436 }, Guard = { 334, 346 }, Ult = { 206, 402 },
			Dash = { 384, 260 }, Upper = { 462, 260 }, Tornado = { 540, 260 }, Rush = { 618, 260 }, Grab = { 404, 168 }, Palm = { 482, 168 }, Blink = { 560, 168 }, Quake = { 306, 256 },
			Twister = { 384, 74 }, Thunder = { 464, 74 }, Clones = { 544, 74 }, Awaken = { 624, 74 },
		}
		for name, spot in spots do
			put(name, spot[1], spot[2])
		end
		for _, item in { card, combo, callout, notice, listButton } do
			item.UIScale.Scale = s * 0.72
		end
		card.UIScale.Scale = s * 0.62
		-- 안 보이던 그림은 다시 붙여야 그려진다
		task.delay(0.2, function()
			for _, name in { "Attack", "Dodge", "Guard" } do
				local view = slots[name].art:FindFirstChildOfClass("ViewportFrame")
				view.Parent = nil
				view.Parent = slots[name].art
			end
		end)
		card.AnchorPoint, card.Position = Vector2.new(0, 0), UDim2.new(0, 14, 0, 86)
		combo.AnchorPoint, combo.Position = Vector2.new(0, 0.5), UDim2.new(0, -90 * s * 0.72, 0.48, 0)
		callout.Position = UDim2.new(0, 0, 0.72, 0)
		notice.Position = UDim2.fromScale(0.38, 0.8)
	else
		local width = 720
		dock.AnchorPoint, dock.Position, dock.Size = Vector2.new(0.5, 1), UDim2.new(0.5, 0, 1, -14), UDim2.fromOffset(width, 150)
		local x = { Dash = 40, Upper = 111, Tornado = 182, Rush = 253, Grab = 467, Palm = 538, Blink = 609, Quake = 680 }
		for name, value in x do
			put(name, value, 72)
		end
		put("Ult", width / 2, 55)
		local right = width / 2 + size.X / 2 / factor
		for i, name in Config.Specials do
			put(name, right - 58 - (4 - i) * 75, 70)
		end
		card.AnchorPoint, card.Position = Vector2.new(0, 1), UDim2.new(0, 20, 1, -26 * factor)
		combo.AnchorPoint, combo.Position = Vector2.new(1, 0.5), UDim2.new(1, -12, 0.4, 0)
		callout.Position = UDim2.new(0, 0, 1, -140 * factor)
		notice.Position = UDim2.new(0.5, 0, 1, -196 * factor)
		hints.Position = UDim2.new(1, -18, 1, -146 * factor)
	end
end

function Hud.show(on)
	play.Visible = on
end

---------------------------------------------------------------- 단추 하나

local function bigButton(parent, label, w, h, size, props)
	local button = new("TextButton", { Text = "", Size = UDim2.fromOffset(w, h), AutoButtonColor = false }, parent)
	for key, value in props do
		button[key] = value
	end
	local body = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(w, h), BackgroundTransparency = 1 }, button)
	plate(body, w, h, GOLD, DEEP, 4, {}, 18)
	text({ Size = UDim2.fromScale(1, 1), TextSize = size, FontFace = font("Heavy"), TextColor3 = INK, Text = label, ZIndex = 2 }, body)
	outline(body:FindFirstChildOfClass("TextLabel"), 0.8, 0).Color = INK
	local scale = new("UIScale", {}, body)
	button.MouseEnter:Connect(function()
		tween(scale, 0.15, { Scale = 1.07 }, Enum.EasingStyle.Back)
	end)
	button.MouseLeave:Connect(function()
		tween(scale, 0.15, { Scale = 1 })
	end)
	return button
end

---------------------------------------------------------------- 시작 화면

function Hud.title(onStart)
	local screen = new("CanvasGroup", { Name = "Title", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 10 }, gui)
	local shade = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0), Size = UDim2.fromScale(1.4, 1.1), BackgroundColor3 = DEEP }, gui)
	new("UIGradient", { Rotation = 90, Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.5), NumberSequenceKeypoint.new(0.4, 0.95), NumberSequenceKeypoint.new(1, 0.15) }) }, shade)
	local box = scaled(new("Frame", { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.fromScale(0.5, 0.96), Size = UDim2.fromOffset(1100, 440), BackgroundTransparency = 1 }, screen))
	-- 붓으로 그은 듯한 주홍 띠 위에 큰 이름
	local logo = new("Frame", { AnchorPoint = MID, Position = UDim2.fromOffset(550, 116), Size = UDim2.fromOffset(1000, 220), BackgroundTransparency = 1, Rotation = -3 }, box)
	para(logo, 900, 112, ColorSequence.new({ ColorSequenceKeypoint.new(0, rgb(120, 10, 24)), ColorSequenceKeypoint.new(0.5, rgb(228, 44, 36)), ColorSequenceKeypoint.new(1, rgb(150, 14, 28)) }), { AnchorPoint = MID, Position = UDim2.fromOffset(500, 128) }, 26)
	para(logo, 760, 10, GOLD, { AnchorPoint = MID, Position = UDim2.fromOffset(450, 66) }, 40)
	para(logo, 760, 10, GOLD, { AnchorPoint = MID, Position = UDim2.fromOffset(550, 191) }, 40)
	local shadow = heavy(logo, { Position = UDim2.fromOffset(7, 9), Size = UDim2.fromScale(1, 1), TextSize = 156, TextColor3 = DEEP, Text = "맞짱 낚시터" }, DEEP, 8, 2)
	shadow.back.TextTransparency = 0
	local name = heavy(logo, { Size = UDim2.fromScale(1, 1), TextSize = 156, Text = "맞짱 낚시터" }, DEEP, 7.5, 2.2)
	name.gradient(ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.new(1, 1, 1)), ColorSequenceKeypoint.new(0.45, rgb(255, 244, 214)), ColorSequenceKeypoint.new(1, rgb(255, 176, 72)) }))
	local logoScale = new("UIScale", { Scale = 1.5 }, logo)
	tween(logoScale, 0.5, { Scale = 1 }, Enum.EasingStyle.Back)
	heavy(box, { Position = UDim2.fromOffset(0, 226), Size = UDim2.new(1, 0, 0, 34), TextSize = 27, Text = "부두 위의 한판 승부" }, DEEP, 3, 0.6)
	local start = bigButton(box, "싸우러 가기", 330, 84, 34, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromOffset(550, 280) })
	heavy(box, { Position = UDim2.fromOffset(0, 384), Size = UDim2.new(1, 0, 0, 26), TextSize = 18, TextColor3 = rgb(232, 222, 214), Text = if Hud.touch then "왼손으로 움직이고, 오른손으로 싸워요" else "WASD 움직이기   ·   클릭 공격   ·   Shift 구르기   ·   F 막기   ·   T 기술표" }, DEEP, 2.2, 0.2)
	Hud.layout()
	local gone = false
	local function go()
		if gone then
			return
		end
		gone = true
		Sound.play("pick")
		tween(logoScale, 0.4, { Scale = 1.25 })
		tween(screen, 0.4, { GroupTransparency = 1 })
		tween(shade, 0.4, { BackgroundTransparency = 1 })
		task.delay(0.45, screen.Destroy, screen)
		task.delay(0.45, shade.Destroy, shade)
		onStart()
	end
	start.Activated:Connect(go)
	local connection
	connection = UserInputService.InputBegan:Connect(function(input)
		if gone then
			connection:Disconnect()
		elseif input.KeyCode == Enum.KeyCode.Return or input.KeyCode == Enum.KeyCode.Space or input.KeyCode == Enum.KeyCode.ButtonA then
			go()
		end
	end)
end

---------------------------------------------------------------- 기술표: 고르면 내 캐릭터가 바로 보여 준다

-- 미리 보기: { 동작, 보여 줄 시간 }
local DEMO = {
	Attack = { { "Jab", 0.24 }, { "Cross", 0.27 }, { "Hook", 0.32 }, { "Kick", 0.44 }, { "Spin", 0.72 } }, Dive = { { "Dive", 0.55 }, { "DiveLand", 0.36 } }, Dodge = { { "Roll", 0.5 } }, Sweep = { { "Roll", 0.44 }, { "Sweep", 0.5 } },
	Guard = { { "Block", 0.7 }, { "Parry", 0.34 } }, Bash = { { "Block", 0.4 }, { "Bash", 0.54 } }, Counter = { { "Block", 0.3 }, { "Parry", 0.22 }, { "Counter", 0.6 } },
	Ult = { { "UltCharge", 1.6 }, { "UltRise", 1.5 }, { "UltDive", 0.3 }, { "UltLand", 1.75 } }, Awaken = { { "Roar", 1.3 } }, Twister = { { "Cast", 1 } }, Clones = { { "Seal", 1.8 } },
}

local function damageOf(name)
	local spec = Config.Moves[name]
	if name == "Attack" then
		local sum = 0
		for _, move in Config.Combo do
			sum += Config.Moves[move].hits[1][2]
		end
		return sum
	elseif not spec then
		return 0
	elseif name == "Twister" then
		return spec.damage * 6 + spec.finish
	elseif name == "Clones" then
		return spec.damage * spec.count + spec.finish
	elseif name == "Dash" then
		return spec.hits[1][2]
	end
	local sum = spec.damage or 0
	for _, hit in spec.hits do
		sum += hit[2]
	end
	return sum
end

local list
Hud.onList = nil -- 기술표를 열고 닫을 때 부르는 함수
function Hud.toggleList()
	if list then
		list.close()
		list = nil
		if Hud.onList then
			Hud.onList(false)
		end
		return
	end
	if filming or Hud.offerOpen() then
		return
	end
	Sound.play("click")
	if Hud.onList then
		Hud.onList(true)
	end
	local size = workspace.CurrentCamera.ViewportSize
	local small = Hud.touch or size.Y < 560
	local W, H = if small then 860 else 1220, if small then 404 else 700
	local screen = new("Frame", { Name = "MoveList", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 8, Active = true }, gui)
	new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(1.4, 1.4), BackgroundColor3 = DEEP, BackgroundTransparency = 0.18, ZIndex = 0 }, screen)
	local panel = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.52), Size = UDim2.fromOffset(W, H), BackgroundTransparency = 1 }, screen)
	local fit = math.min(1.25, size.X * 0.97 / W, size.Y * 0.95 / H)
	local grow = new("UIScale", { Scale = fit * 0.94 }, panel)
	tween(grow, 0.2, { Scale = fit }, Enum.EasingStyle.Back)
	para(panel, 330, 58, ColorSequence.new(rgb(214, 40, 34), rgb(116, 12, 28)), { Position = UDim2.fromOffset(-8, 0) }, 22)
	heavy(panel, { Position = UDim2.fromOffset(30, 0), Size = UDim2.fromOffset(260, 58), TextSize = 38, TextXAlignment = Enum.TextXAlignment.Left, Text = "기술표" }, DEEP, 4, 1.4)
	local close = bigButton(panel, "닫기", 124, 48, 21, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, 0, 0, 4) })

	local side = if small then 290 else 400
	local columns = if small then 3 else 4
	local wide = W - side - 24
	local cell = math.floor(wide / columns) - 6
	local scroll = new("ScrollingFrame", { Position = UDim2.fromOffset(0, 72), Size = UDim2.fromOffset(wide + 8, H - 76), CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 5, ScrollBarImageColor3 = AMBER, ScrollingDirection = Enum.ScrollingDirection.Y }, panel)
	new("UIListLayout", { SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 6) }, scroll)

	-- 오른쪽: 미리 보기
	local stage = new("Frame", { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, 0, 0, 72), Size = UDim2.fromOffset(side, H - 76), BackgroundColor3 = Color3.new(1, 1, 1) }, panel)
	round(stage, 6)
	local stageTint = new("UIGradient", { Rotation = 60, Color = ColorSequence.new(rgb(58, 48, 70), DEEP) }, stage)
	local stageEdge = stroke(stage, AMBER, 2, 0.1)
	local viewTall = if small then 168 else 368
	local view = new("ViewportFrame", { Size = UDim2.new(1, 0, 0, viewTall), Ambient = rgb(150, 142, 164), LightColor = rgb(255, 238, 214), LightDirection = Vector3.new(0.5, -1, 0.9) }, stage)
	local world = new("WorldModel", {}, view)
	local floor = new("Part", { Shape = Enum.PartType.Cylinder, Size = Vector3.new(0.3, 11, 11), CFrame = CFrame.new(0, -3.2, 0) * CFrame.Angles(0, 0, math.pi / 2), Color = rgb(70, 60, 84), Material = Enum.Material.SmoothPlastic, Anchored = true }, world)
	floor.Transparency = 0.25
	view.CurrentCamera = new("Camera", { FieldOfView = if small then 34 else 30, CFrame = CFrame.lookAt(Vector3.new(-8.6, 2.6, -12.6), Vector3.new(0, 0, -0.6)) }, view)
	local puppet = player.Character and Fx.puppet(player.Character, world)
	local title = heavy(stage, { Position = UDim2.fromOffset(18, viewTall - 4), Size = UDim2.new(1, -36, 0, 44), TextSize = if small then 26 else 34, TextXAlignment = Enum.TextXAlignment.Left, Text = "" }, DEEP, 3.4, 1)
	local info = heavy(stage, { Position = UDim2.fromOffset(18, viewTall + 38), Size = UDim2.new(1, -36, 0, 24), TextSize = 16, TextColor3 = AMBER, TextXAlignment = Enum.TextXAlignment.Left, Text = "" }, DEEP, 2.2, 0.2)
	local tip = text({ Position = UDim2.fromOffset(18, viewTall + 68), Size = UDim2.new(1, -36, 0, 96), TextSize = if small then 16 else 18, TextColor3 = rgb(236, 226, 218), FontFace = font("Medium"), TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top, TextWrapped = true, Text = "" }, stage)

	local attack, dodge, guardKey = if Hud.touch then "공격" else keyNames.Attack or "클릭", if Hud.touch then "구르기" else keyNames.Dodge or "Shift", if Hud.touch then "막기" else keyNames.Guard or "F"
	local function rowsOf(names)
		local rows = {}
		for i, name in names do
			rows[i] = { name, if Hud.touch then "단추" else keyNames[name] or "", Config.Moves[name].label, Config.Moves[name].tip }
		end
		return rows
	end
	local sections = {
		{ "기본기", CREAM, {
			{ "Attack", attack .. " 연속", "연속 공격", "다섯 번까지 이어져요. 마지막 돌려차기는 크게 날려요" },
			{ "Dive", "점프 + " .. attack, "공중 내려찍기", "떨어진 자리 둘레의 상대를 띄워요" },
			{ "Dodge", dodge, "구르기", "맞기 직전에 아슬아슬하게 피하면 상대가 느려져요" },
			{ "Sweep", dodge .. " → " .. attack, "바닥 쓸기", "구른 바로 다음에 다리를 걸어 넘어뜨려요" },
			{ "Guard", guardKey, "막기 · 받아치기", "맞기 직전에 누르면 받아쳐서 상대가 휘청여요. 빨간 느낌표는 못 막아요" },
			{ "Bash", guardKey .. " + " .. attack, "철산고", "막는 도중에 어깨로 쾅! 멀리 밀어내서 물에 빠뜨리기 좋아요" },
			{ "Counter", "받아친 뒤 " .. attack, "섬광 반격", "받아치기에 성공하고 바로 공격하면 나가는 강한 한 방" },
		} },
		{ "기술", CORAL, rowsOf(Config.Skills) },
		{ "특별 스킬", AMBER, rowsOf(Config.Specials) },
		{ "필살기", VIOLET, rowsOf({ "Ult" }) },
	}

	local shown, demo, step, clock = nil, nil, 1, 0
	local cells = {}
	local function select(row)
		if shown == row then
			return
		end
		shown = row
		local name = row[1]
		demo, step, clock = DEMO[name] or { { Config.Moves[name].clip, Clips.get(Config.Moves[name].clip).d } }, 1, 0
		title.set(row[3], ACCENT[name]:Lerp(CREAM, 0.35))
		stageEdge.Color = ACCENT[name]
		stageTint.Color = ColorSequence.new(ACCENT[name]:Lerp(INK, 0.62), DEEP)
		local spec = Config.Moves[name]
		local bits = {}
		local harm = damageOf(name)
		if harm > 0 then
			table.insert(bits, "피해 " .. harm .. (if name == "Thunder" then " × " .. spec.count .. "발" else ""))
		end
		if name == "Ult" then
			table.insert(bits, "게이지 100%")
		elseif spec and spec.cooldown then
			table.insert(bits, "대기 " .. spec.cooldown .. "초")
		end
		info.set(row[2] .. (if #bits > 0 then "   ·   " .. table.concat(bits, "   ·   ") else ""))
		tip.Text = row[4]
		for other, item in cells do
			local on = other == row
			item.edge.Color = tint(if on then ACCENT[other[1]] else rgb(92, 80, 104))
			item.scale.Scale = if on then 1.03 else 1
		end
	end
	local order = 0
	for _, section in sections do
		order += 1
		local header = new("Frame", { LayoutOrder = order, Size = UDim2.fromOffset(wide, 24), BackgroundTransparency = 1 }, scroll)
		para(header, 15, 17, section[2], { Position = UDim2.fromOffset(2, 4) }, 24)
		heavy(header, { Position = UDim2.fromOffset(24, 0), Size = UDim2.fromOffset(200, 24), TextSize = 18, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = section[2]:Lerp(CREAM, 0.3), Text = section[1] }, DEEP, 2, 0.4)
		order += 1
		local rows = section[3]
		local lines = math.ceil(#rows / columns)
		local tall = 66
		local grid = new("Frame", { LayoutOrder = order, Size = UDim2.fromOffset(wide, lines * (tall + 6)), BackgroundTransparency = 1 }, scroll)
		for i, row in rows do
			local w = if #rows == 1 then cell * 2 + 6 else cell
			local button = new("TextButton", { Position = UDim2.fromOffset(((i - 1) % columns) * (cell + 6) + 2, math.floor((i - 1) / columns) * (tall + 6)), Size = UDim2.fromOffset(w, tall), Text = "", AutoButtonColor = false, Name = row[1] }, grid)
			local body = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, button)
			local _, _, _, edge = plate(body, w, tall, ColorSequence.new(rgb(58, 50, 70), rgb(28, 24, 36)), rgb(92, 80, 104), 1.6, {}, 10)
			local art = new("Frame", { AnchorPoint = Vector2.new(0, 0.5), Position = UDim2.new(0, 10, 0.5, 0), Size = UDim2.fromOffset(54, 56), BackgroundTransparency = 1, ZIndex = 2 }, body)
			local icon = ICONS[row[1]]
			figure(art, icon[1], CREAM, ACCENT[row[1]], icon[2], icon[3])
			heavy(body, { Position = UDim2.fromOffset(66, 9), Size = UDim2.fromOffset(w - 72, 22), TextSize = 16, TextXAlignment = Enum.TextXAlignment.Left, Text = row[3], ZIndex = 2 }, DEEP, 2.2, 0.35).front.ZIndex = 2
			if row[2] ~= "" then
				local _, label = keyCap(body, { Position = UDim2.fromOffset(66, 37), ZIndex = 2 })
				label.Text, label.ZIndex = row[2], 3
			end
			cells[row] = { edge = edge, scale = new("UIScale", {}, body) }
			button.MouseEnter:Connect(function()
				select(row)
			end)
			button.Activated:Connect(function()
				Sound.play("click")
				select(row)
			end)
		end
	end
	select(sections[1][3][1])

	local pose = {}
	local connection = RunService.RenderStepped:Connect(function(dt)
		if not puppet then
			return
		end
		clock += dt
		local now = demo[step]
		if now and clock > now[2] then
			clock -= now[2]
			step += 1
			now = demo[step]
		end
		if not now then
			-- 한 바퀴 돌고 잠깐 쉬었다가 다시
			puppet.pose("Guard", CFrame.identity)
			if clock > 0.5 then
				step, clock = 1, 0
			end
			return
		end
		puppet.pose(Clips.sample(Clips.get(now[1]), clock, pose), CFrame.identity)
	end)
	close.Activated:Connect(Hud.toggleList)
	list = {
		close = function()
			connection:Disconnect()
			screen:Destroy()
		end,
	}
end
function Hud.listOpen()
	return list ~= nil
end
listButton.Activated:Connect(Hud.toggleList)

---------------------------------------------------------------- 강화 고르기

local offer
function Hud.closeOffer()
	if offer then
		local old = offer
		offer = nil
		old.close()
	end
end
function Hud.choose(index)
	if offer then
		offer.pick(index)
	end
end
function Hud.offer(names, onPick)
	Hud.closeOffer()
	if list then
		Hud.toggleList()
	end
	local screen = new("CanvasGroup", { Name = "Offer", Size = UDim2.fromScale(1, 1), BackgroundColor3 = DEEP, BackgroundTransparency = 0.35, GroupTransparency = 1, ZIndex = 9, Active = true }, gui)
	tween(screen, 0.25, { GroupTransparency = 0 })
	local size = workspace.CurrentCamera.ViewportSize
	local box = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(980, 530), BackgroundTransparency = 1 }, screen)
	new("UIScale", { Scale = math.min(1.15, size.X / 1010, size.Y / 550) }, box)
	para(box, 700, 58, ColorSequence.new({ ColorSequenceKeypoint.new(0, rgb(120, 10, 24)), ColorSequenceKeypoint.new(0.5, rgb(214, 40, 34)), ColorSequenceKeypoint.new(1, rgb(120, 10, 24)) }), { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0) }, 24)
	heavy(box, { Size = UDim2.new(1, 0, 0, 58), TextSize = 36, Text = "하나를 골라 더 강해지자" }, DEEP, 4, 1.2)
	local picked = false
	local function close()
		tween(screen, 0.25, { GroupTransparency = 1 })
		task.delay(0.3, screen.Destroy, screen)
	end
	local cards = {}
	local function pick(index)
		if picked or not cards[index] then
			return
		end
		picked = true
		Sound.play("pick")
		onPick(index)
		for i, item in cards do
			tween(item.scale, 0.25, { Scale = if i == index then 1.1 else 0.86 }, Enum.EasingStyle.Back)
		end
		cards[index].glint.BackgroundTransparency = 0.1
		tween(cards[index].glint, 0.4, { BackgroundTransparency = 1 })
		offer = nil
		task.delay(0.35, close)
	end
	for i, name in names do
		local upgrade = Config.Upgrades[name]
		local w, h = 316, 420
		local button = new("TextButton", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromOffset(490 + (i - 2) * 304, 86), Size = UDim2.fromOffset(278, h), Text = "", AutoButtonColor = false }, box)
		local body = new("Frame", { AnchorPoint = MID, Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(w, h), BackgroundTransparency = 1 }, button)
		local _, _, _, edge = plate(body, w, h, ColorSequence.new(upgrade.color:Lerp(INK, 0.5), DEEP), upgrade.color, 4, {}, 6)
		local art = new("Frame", { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 8, 0, 30), Size = UDim2.fromOffset(190, 190), BackgroundTransparency = 1, ZIndex = 2 }, body)
		figure(art, upgrade.icon, CREAM, upgrade.color, "RightArm")
		para(body, 292, 48, ColorSequence.new(upgrade.color:Lerp(DEEP, 0.2), upgrade.color:Lerp(DEEP, 0.65)), { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 236), ZIndex = 2 }, 14)
		heavy(body, { Position = UDim2.fromOffset(0, 236), Size = UDim2.new(1, 0, 0, 48), TextSize = 29, Text = upgrade.label, ZIndex = 3 }, DEEP, 3.4, 1).front.ZIndex = 3
		text({ Position = UDim2.fromOffset(36, 298), Size = UDim2.new(1, -78, 0, 50), TextSize = 18, FontFace = font("Medium"), TextWrapped = true, Text = upgrade.note, ZIndex = 2 }, body)
		local have = player:GetAttribute("Up_" .. name) or 0
		if have > 0 then
			heavy(body, { Position = UDim2.fromOffset(46, 22), Size = UDim2.fromOffset(120, 24), TextSize = 17, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = upgrade.color, Text = "지금 " .. have .. "단계", ZIndex = 3 }, DEEP, 2.2, 0.3).front.ZIndex = 3
		end
		if not Hud.touch then
			local cap, label = keyCap(body, { AnchorPoint = MID, Position = UDim2.new(0.5, -18, 1, -38), Size = UDim2.fromOffset(0, 32), ZIndex = 3 })
			label.Text, label.TextSize, label.ZIndex = tostring(i), 20, 4
			cap.UIPadding.PaddingLeft, cap.UIPadding.PaddingRight = UDim.new(0, 12), UDim.new(0, 12)
		end
		local glint = para(body, w, h, Color3.new(1, 1, 1), { BackgroundTransparency = 1, ZIndex = 5 }, 6)
		local scale = new("UIScale", { Scale = 0.6 }, body)
		tween(scale, 0.35, { Scale = 1 }, Enum.EasingStyle.Back, nil, i * 0.06)
		button.MouseEnter:Connect(function()
			if not picked then
				tween(scale, 0.15, { Scale = 1.05 })
				edge.Color = ColorSequence.new(CREAM)
			end
		end)
		button.MouseLeave:Connect(function()
			if not picked then
				tween(scale, 0.15, { Scale = 1 })
				edge.Color = ColorSequence.new(upgrade.color)
			end
		end)
		button.Activated:Connect(function()
			pick(i)
		end)
		cards[i] = { scale = scale, glint = glint }
	end
	offer = { pick = pick, close = close }
end
function Hud.offerOpen()
	return offer ~= nil
end

return Hud
