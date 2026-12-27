-- 화면 효과(클라이언트): 타격, 먼지, 물보라, 예고 표시, 카메라 흔들림
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")
local Lighting = game:GetService("Lighting")

local Rig = require(script.Parent.Rig)
local Clips = require(script.Parent.Clips)

local Fx = {}
local rgb = Color3.fromRGB
local TEXTURE = "rbxasset://textures/particles/"
local folder = Instance.new("Folder")
folder.Name = "BrawlEffects"
folder.Parent = workspace

Fx.WARM, Fx.HOT, Fx.AQUA, Fx.RED, Fx.CREAM = rgb(255, 206, 122), rgb(255, 134, 62), rgb(120, 226, 240), rgb(255, 74, 58), rgb(255, 246, 230)

local function part(props)
	local item = Instance.new("Part")
	item.Anchored, item.CanCollide, item.CanQuery, item.CanTouch, item.CastShadow = true, false, false, false, false
	for key, value in props do
		item[key] = value
	end
	item.Parent = folder
	return item
end

local function tween(item, time, goal, style, direction, wait)
	local t = TweenService:Create(item, TweenInfo.new(time, style or Enum.EasingStyle.Quad, direction or Enum.EasingDirection.Out, 0, false, wait or 0), goal)
	t:Play()
	return t
end

local function curve(...)
	local points = {}
	for _, point in { ... } do
		table.insert(points, NumberSequenceKeypoint.new(point[1], point[2]))
	end
	return NumberSequence.new(points)
end

local function anchor(position, life)
	local item = part({ Transparency = 1, Size = Vector3.new(0.2, 0.2, 0.2), CFrame = if typeof(position) == "CFrame" then position else CFrame.new(position) })
	Debris:AddItem(item, life or 1.5)
	return item
end

local function emit(parent, count, props)
	local emitter = Instance.new("ParticleEmitter")
	emitter.Enabled = false
	emitter.LightInfluence = 0
	for key, value in props do
		emitter[key] = value
	end
	emitter.Parent = parent
	emitter:Emit(count)
	return emitter
end

---------------------------------------------------------------- 카메라

local trauma, kick, fov = 0, Vector3.zero, 0
Fx.baseFov = 70

function Fx.shake(amount)
	trauma = math.min(1.1, math.max(trauma, amount))
end

function Fx.push(direction, power)
	kick += direction * power
end

function Fx.zoom(amount)
	fov = amount
end

RunService:BindToRenderStep("BrawlCamera", Enum.RenderPriority.Camera.Value + 1, function(dt)
	local camera = workspace.CurrentCamera
	if trauma > 0.01 or kick.Magnitude > 0.01 then
		local now, power = os.clock() * 24, trauma * trauma
		local function noise(seed)
			return math.noise(now, seed) * power
		end
		camera.CFrame = (camera.CFrame + kick) * CFrame.new(noise(1) * 1.6, noise(7) * 1.6, 0) * CFrame.Angles(noise(13) * 0.05, noise(19) * 0.05, noise(29) * 0.07)
	end
	trauma = math.max(0, trauma - dt * 2.6)
	kick *= math.exp(-dt * 16)
	fov *= math.exp(-dt * 7)
	if camera.CameraType ~= Enum.CameraType.Scriptable then
		camera.FieldOfView = Fx.baseFov + fov
	end
end)

---------------------------------------------------------------- 세상 위치를 따라다니는 화면 글자(피해 숫자, 느낌표, 체력 막대)

local overlay = Instance.new("ScreenGui")
overlay.Name, overlay.ResetOnSpawn, overlay.IgnoreGuiInset, overlay.DisplayOrder = "BrawlWorld", false, true, 1
overlay.Parent = game:GetService("Players").LocalPlayer:WaitForChild("PlayerGui")
Fx.overlay = overlay
local pins = {}

-- target 은 위치 또는 부품. rise 만큼 떠오르며 life 초 뒤에 사라진다(없으면 계속)
function Fx.pin(frame, target, offset, rise, life)
	local scale = Instance.new("UIScale")
	scale.Name = "Distance"
	scale.Parent = frame
	frame.AnchorPoint = Vector2.new(0.5, 0.5)
	frame.Visible = false
	frame.Parent = overlay
	pins[frame] = { target = target, offset = offset, rise = rise or 0, life = life, start = os.clock(), scale = scale }
	return frame
end

RunService:BindToRenderStep("BrawlPins", Enum.RenderPriority.Camera.Value + 2, function()
	local camera, now = workspace.CurrentCamera, os.clock()
	local base = math.clamp(camera.ViewportSize.Y / 780, 0.55, 1.4)
	for frame, pin in pins do
		local age = now - pin.start
		local isPart = typeof(pin.target) == "Instance"
		if (pin.life and age > pin.life) or (isPart and not pin.target.Parent) or not frame.Parent then
			pins[frame] = nil
			frame:Destroy()
			continue
		end
		local lift = if pin.life then pin.rise * (1 - (1 - math.min(1, age / pin.life)) ^ 3) else 0
		local point = camera:WorldToViewportPoint((if isPart then pin.target.Position else pin.target) + pin.offset + Vector3.new(0, lift, 0))
		frame.Visible = point.Z > 1 and point.Z < 110
		frame.Position = UDim2.fromOffset(point.X, point.Y)
		pin.scale.Scale = base * math.clamp(24 / math.max(point.Z, 1), 0.62, 1.25)
	end
end)

---------------------------------------------------------------- 타격

local function floorBelow(position)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain, workspace:FindFirstChild("Map") }
	params.IgnoreWater = false
	local hit = workspace:Raycast(position + Vector3.new(0, 2, 0), Vector3.new(0, -30, 0), params)
	return if hit then hit.Position else Vector3.new(position.X, 4, position.Z), hit and hit.Material == Enum.Material.Water
end
Fx.floorBelow = floorBelow

function Fx.dust(position, count, size)
	local floor, water = floorBelow(position)
	if water then
		return
	end
	size = size or 1
	emit(anchor(floor + Vector3.new(0, 0.3, 0)), count, {
		Texture = TEXTURE .. "smoke_main.dds", Color = ColorSequence.new(rgb(226, 196, 164)), LightInfluence = 0.7,
		Size = curve({ 0, 0.7 * size }, { 0.3, 1.8 * size }, { 1, 2.6 * size }), Transparency = curve({ 0, 0.55 }, { 0.4, 0.75 }, { 1, 1 }),
		Lifetime = NumberRange.new(0.35, 0.75), Speed = NumberRange.new(7 * size, 14 * size), Drag = 5, SpreadAngle = Vector2.new(86, 86),
		Rotation = NumberRange.new(0, 360), RotSpeed = NumberRange.new(-90, 90), EmissionDirection = Enum.NormalId.Top,
	})
end

-- 바닥에 퍼지는 충격 고리
function Fx.ring(position, radius, color, time)
	local board = part({ Transparency = 1, Size = Vector3.new(radius * 2, 0.05, radius * 2), Position = position + Vector3.new(0, 0.12, 0) })
	local gui = Instance.new("SurfaceGui")
	gui.Face, gui.LightInfluence, gui.Brightness = Enum.NormalId.Top, 0, 2
	gui.SizingMode, gui.PixelsPerStud = Enum.SurfaceGuiSizingMode.PixelsPerStud, 20
	gui.Parent = board
	local circle = Instance.new("Frame")
	circle.AnchorPoint, circle.Position, circle.Size = Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5), UDim2.fromScale(0.15, 0.15)
	circle.BackgroundTransparency = 1
	circle.Parent = gui
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0.5, 0)
	corner.Parent = circle
	local stroke = Instance.new("UIStroke")
	stroke.Color, stroke.Thickness = color, 26
	stroke.Parent = circle
	tween(circle, time, { Size = UDim2.fromScale(0.94, 0.94) }, Enum.EasingStyle.Quart)
	tween(stroke, time, { Thickness = 0, Transparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
	Debris:AddItem(board, time + 0.05)
end

function Fx.light(position, color, range, brightness, time)
	local lamp = Instance.new("PointLight")
	lamp.Color, lamp.Range, lamp.Brightness, lamp.Shadows = color, range, brightness, false
	lamp.Parent = anchor(position, time + 0.05)
	tween(lamp, time, { Brightness = 0 })
end

function Fx.impact(position, direction, kind)
	local big = kind == "heavy" or kind == "ult"
	local size = if kind == "ult" then 1.7 elseif big then 1.35 else 0.85
	local color = if kind == "block" then Fx.AQUA elseif big then Fx.HOT else Fx.WARM
	local flat = if direction and direction.Magnitude > 0.1 then direction.Unit else Vector3.yAxis
	local base = anchor(CFrame.lookAt(position, position + flat))
	emit(base, 1, { Texture = "rbxasset://textures/glow.png", Color = ColorSequence.new(Fx.CREAM, color), LightEmission = 1, ZOffset = 2, Size = curve({ 0, 5.5 * size }, { 1, 1 }), Transparency = curve({ 0, 0.05 }, { 1, 1 }), Lifetime = NumberRange.new(0.1), Speed = NumberRange.new(0) })
	emit(base, 1, { Texture = TEXTURE .. "explosion01_shockwave_main.dds", Color = ColorSequence.new(color), LightEmission = 0.9, ZOffset = 1.5, Size = curve({ 0, 0.8 }, { 0.5, 5 * size }, { 1, 6.2 * size }), Transparency = curve({ 0, 0.15 }, { 0.5, 0.5 }, { 1, 1 }), Lifetime = NumberRange.new(if big then 0.26 else 0.18), Speed = NumberRange.new(0), Rotation = NumberRange.new(0, 360) })
	emit(base, if big then 22 else 10, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(Fx.CREAM, color), LightEmission = 1, ZOffset = 1, Size = curve({ 0, 0.55 * size }, { 1, 0 }), Squash = curve({ 0, 2.2 }, { 1, 1 }), Orientation = Enum.ParticleOrientation.VelocityParallel, Lifetime = NumberRange.new(0.14, 0.36), Speed = NumberRange.new(26 * size, 58 * size), Drag = 6, Acceleration = Vector3.new(0, -50, 0), SpreadAngle = Vector2.new(64, 64), EmissionDirection = Enum.NormalId.Front })
	if big then
		emit(base, 6, { Texture = TEXTURE .. "smoke_main.dds", Color = ColorSequence.new(rgb(255, 224, 196)), LightInfluence = 0.5, Size = curve({ 0, 1.2 }, { 1, 3.6 * size }), Transparency = curve({ 0, 0.6 }, { 1, 1 }), Lifetime = NumberRange.new(0.25, 0.5), Speed = NumberRange.new(6, 14), Drag = 4, SpreadAngle = Vector2.new(50, 50), Rotation = NumberRange.new(0, 360), EmissionDirection = Enum.NormalId.Front })
		Fx.light(position, color, 16 * size, 5, 0.18)
	end
end

function Fx.flash(character, color, time)
	local glow = Instance.new("Highlight")
	glow.FillColor, glow.FillTransparency, glow.OutlineTransparency, glow.DepthMode = color, 0.15, 1, Enum.HighlightDepthMode.Occluded
	glow.Adornee = character
	glow.Parent = folder
	tween(glow, time, { FillTransparency = 1 })
	Debris:AddItem(glow, time)
end

-- 초승달 모양 궤적: 발차기와 회전 기술
function Fx.slash(center, radius, from, to, color, height)
	local function point(angle)
		return center * CFrame.Angles(0, math.rad(angle), 0) * CFrame.new(0, height or 0, -radius)
	end
	local base = anchor(center, 0.4)
	local steps = math.max(2, math.ceil(math.abs(to - from) / 80))
	local last
	for i = 0, steps do
		local alpha = i / steps
		local at = Instance.new("Attachment")
		at.Parent = base
		local side = if to > from then 1 else -1
		at.WorldCFrame = point(from + (to - from) * alpha) * CFrame.Angles(0, if side > 0 then math.pi else 0, 0)
		if last then
			local beam = Instance.new("Beam")
			beam.Attachment0, beam.Attachment1 = last, at
			local bend = radius * math.tan(math.rad(math.abs(to - from) / steps / 4)) * 4 / 3
			beam.CurveSize0, beam.CurveSize1 = bend, bend
			beam.Segments = 14
			beam.FaceCamera = true
			beam.LightEmission, beam.LightInfluence = 0.7, 0
			beam.Color = ColorSequence.new(color)
			local w0, w1 = math.sin(math.pi * (i - 1) / steps), math.sin(math.pi * alpha)
			beam.Width0, beam.Width1 = w0 * 0.85 + 0.03, w1 * 0.85 + 0.03
			beam.Transparency = curve({ 0, 0.5 }, { 1, 0.5 })
			beam.Parent = base
			tween(beam, 0.22, { Width0 = 0, Width1 = 0 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0.05)
		end
		last = at
	end
end

function Fx.number(position, text, color, size)
	local holder = Instance.new("Frame")
	holder.Size, holder.BackgroundTransparency = UDim2.fromOffset(300, 80), 1
	local label = Instance.new("TextLabel")
	label.AnchorPoint, label.Position = Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5)
	label.Size, label.BackgroundTransparency, label.Text = UDim2.fromScale(1, 1), 1, text
	label.FontFace = Font.fromName("GothamSSm", Enum.FontWeight.Heavy, Enum.FontStyle.Italic)
	label.TextSize, label.TextColor3 = size, color
	label.Parent = holder
	local stroke = Instance.new("UIStroke")
	stroke.Thickness, stroke.Color, stroke.Transparency = 3, rgb(34, 16, 22), 0.1
	stroke.Parent = label
	local scale = Instance.new("UIScale")
	scale.Scale = 1.8
	scale.Parent = label
	tween(scale, 0.16, { Scale = 1 }, Enum.EasingStyle.Back)
	tween(label, 0.3, { TextTransparency = 1 }, nil, nil, 0.5)
	tween(stroke, 0.3, { Transparency = 1 }, nil, nil, 0.5)
	Fx.pin(holder, position, Vector3.new(math.random(-14, 14) / 10, 2.2, math.random(-6, 6) / 10), 2.8, 0.82)
end

---------------------------------------------------------------- 물

function Fx.splash(position, size)
	local at = Vector3.new(position.X, 0.1, position.Z)
	local base = anchor(at, 2.2)
	emit(base, math.floor(22 * size) + 6, { Texture = TEXTURE .. "smoke_main.dds", Color = ColorSequence.new(rgb(236, 248, 255)), LightInfluence = 0.5, Size = curve({ 0, 0.8 * size }, { 0.4, 1.9 * size }, { 1, 0.6 }), Transparency = curve({ 0, 0.25 }, { 0.6, 0.55 }, { 1, 1 }), Lifetime = NumberRange.new(0.6, 1.1), Speed = NumberRange.new(20 * size, 40 * size), SpreadAngle = Vector2.new(20, 20), Acceleration = Vector3.new(0, -62, 0), Rotation = NumberRange.new(0, 360), EmissionDirection = Enum.NormalId.Top })
	emit(base, math.floor(30 * size), { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(rgb(220, 244, 255)), LightEmission = 0.4, Size = curve({ 0, 0.4 }, { 1, 0.1 }), Lifetime = NumberRange.new(0.6, 1.2), Speed = NumberRange.new(16 * size, 44 * size), SpreadAngle = Vector2.new(42, 42), Acceleration = Vector3.new(0, -70, 0), EmissionDirection = Enum.NormalId.Top })
	Fx.ring(at, 6 * size + 2, rgb(226, 244, 255), 0.9)
	task.delay(0.18, Fx.ring, at, 10 * size + 2, rgb(200, 232, 250), 1.2)
end

---------------------------------------------------------------- 예고 표시

local function ground(size, cf, life)
	local board = part({ Transparency = 1, Size = size, CFrame = cf })
	local gui = Instance.new("SurfaceGui")
	gui.Face, gui.LightInfluence, gui.Brightness = Enum.NormalId.Top, 0, 1.6
	gui.SizingMode, gui.PixelsPerStud = Enum.SurfaceGuiSizingMode.PixelsPerStud, 20
	gui.ZOffset = 1
	gui.Parent = board
	Debris:AddItem(board, life)
	return gui
end

local function shape(gui, scale, color, transparency, corner)
	local frame = Instance.new("Frame")
	frame.AnchorPoint, frame.Position, frame.Size = Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5), scale
	frame.BackgroundColor3, frame.BackgroundTransparency, frame.BorderSizePixel = color, transparency, 0
	frame.Parent = gui
	local round = Instance.new("UICorner")
	round.CornerRadius = corner
	round.Parent = frame
	return frame
end

function Fx.circle(position, radius, time)
	local floor = floorBelow(position)
	local gui = ground(Vector3.new(radius * 2, 0.05, radius * 2), CFrame.new(floor + Vector3.new(0, 0.14, 0)), time + 0.12)
	local round = UDim.new(0.5, 0)
	local edge = shape(gui, UDim2.new(1, -12, 1, -12), Fx.RED, 0.82, round)
	local stroke = Instance.new("UIStroke")
	stroke.Color, stroke.Thickness, stroke.Transparency = Fx.RED, 5, 0.1
	stroke.Parent = edge
	local fill = shape(gui, UDim2.fromScale(0.05, 0.05), Fx.RED, 0.55, round)
	tween(fill, time, { Size = UDim2.new(1, -12, 1, -12) }, Enum.EasingStyle.Linear)
	tween(edge, 0.1, { BackgroundTransparency = 0.3, BackgroundColor3 = Fx.CREAM }, nil, nil, time)
end

function Fx.lane(cf, length, width, time)
	local floor = floorBelow(cf.Position)
	local middle = CFrame.new(Vector3.new(cf.X, floor.Y + 0.14, cf.Z)) * cf.Rotation * CFrame.new(0, 0, -length / 2)
	local gui = ground(Vector3.new(width, 0.05, length), middle, time + 0.12)
	local edge = shape(gui, UDim2.new(1, -10, 1, -10), Fx.RED, 0.84, UDim.new(0, 16))
	local stroke = Instance.new("UIStroke")
	stroke.Color, stroke.Thickness, stroke.Transparency = Fx.RED, 5, 0.1
	stroke.Parent = edge
	local fill = shape(gui, UDim2.new(1, -10, 0, 0), Fx.RED, 0.5, UDim.new(0, 16))
	fill.AnchorPoint, fill.Position = Vector2.new(0.5, 1), UDim2.new(0.5, 0, 1, -5)
	tween(fill, time, { Size = UDim2.new(1, -10, 1, -10) }, Enum.EasingStyle.Linear)
end

-- 머리 위 느낌표: 곧 공격한다는 신호
function Fx.alert(character, heavy, time)
	local head = character:FindFirstChild("Head")
	if not head then
		return
	end
	local mark = Instance.new("Frame")
	mark.Size, mark.BackgroundTransparency = UDim2.fromOffset(46, 46), 1
	local gem = Instance.new("Frame")
	gem.AnchorPoint, gem.Position, gem.Size = Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5), UDim2.fromScale(0.74, 0.74)
	gem.Rotation, gem.BackgroundColor3, gem.BorderSizePixel = 45, if heavy then Fx.RED else rgb(255, 190, 72), 0
	gem.Parent = mark
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0.2, 0)
	corner.Parent = gem
	local edge = Instance.new("UIStroke")
	edge.Color, edge.Thickness, edge.Transparency = rgb(34, 16, 22), 3, 0.15
	edge.Parent = gem
	local label = Instance.new("TextLabel")
	label.Size, label.BackgroundTransparency, label.Text, label.TextSize = UDim2.fromScale(1, 1), 1, "!", 32
	label.TextColor3, label.FontFace = if heavy then Fx.CREAM else rgb(34, 16, 22), Font.fromName("GothamSSm", Enum.FontWeight.Heavy)
	label.Parent = mark
	local scale = Instance.new("UIScale")
	scale.Scale = 0.2
	scale.Parent = gem
	tween(scale, 0.18, { Scale = 1 }, Enum.EasingStyle.Back)
	Fx.pin(mark, head, Vector3.new(0, 2.9 * character:GetScale() + 0.5, 0), 0, math.max(0.3, time))
end

---------------------------------------------------------------- 기술 효과

function Fx.palm(origin, direction, speed, range)
	local ball = part({ Shape = Enum.PartType.Ball, Material = Enum.Material.Neon, Color = Fx.CREAM, Size = Vector3.new(1.5, 1.5, 1.5), CFrame = CFrame.lookAt(origin, origin + direction) })
	local shell = part({ Shape = Enum.PartType.Ball, Material = Enum.Material.ForceField, Color = Fx.AQUA, Size = Vector3.new(4, 4, 4), CFrame = ball.CFrame })
	local lamp = Instance.new("PointLight")
	lamp.Color, lamp.Range, lamp.Brightness = Fx.AQUA, 18, 4
	lamp.Parent = ball
	local swirl = emit(ball, 0, { Texture = TEXTURE .. "smoke_main.dds", Color = ColorSequence.new(Fx.CREAM, Fx.AQUA), LightEmission = 0.9, Size = curve({ 0, 3 }, { 1, 0.4 }), Transparency = curve({ 0, 0.45 }, { 1, 1 }), Lifetime = NumberRange.new(0.25, 0.45), Speed = NumberRange.new(1, 4), Rate = 90, Rotation = NumberRange.new(0, 360), RotSpeed = NumberRange.new(-200, 200) })
	swirl.Enabled = true
	local time = range / speed
	tween(ball, time, { Position = origin + direction * range }, Enum.EasingStyle.Linear)
	tween(shell, time, { Position = origin + direction * range, Size = Vector3.new(6, 6, 6) }, Enum.EasingStyle.Linear)
	emit(anchor(CFrame.lookAt(origin, origin + direction)), 1, { Texture = TEXTURE .. "explosion01_shockwave_main.dds", Color = ColorSequence.new(Fx.AQUA), LightEmission = 1, Size = curve({ 0, 1 }, { 1, 9 }), Transparency = curve({ 0, 0.1 }, { 1, 1 }), Lifetime = NumberRange.new(0.25), Speed = NumberRange.new(0.01), Orientation = Enum.ParticleOrientation.VelocityPerpendicular, EmissionDirection = Enum.NormalId.Front })
	Debris:AddItem(ball, time)
	Debris:AddItem(shell, time)
	return ball
end

function Fx.aura(character, time, color)
	local root = character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	local at = Instance.new("Attachment")
	at.Position = Vector3.new(0, -2.6, 0)
	at.Parent = root
	local swirl = emit(at, 0, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(Fx.CREAM, color), LightEmission = 1, Size = curve({ 0, 0.7 }, { 1, 0 }), Lifetime = NumberRange.new(0.35, 0.7), Speed = NumberRange.new(8, 18), Rate = 120, SpreadAngle = Vector2.new(24, 24), EmissionDirection = Enum.NormalId.Top })
	local glow = emit(at, 0, { Texture = "rbxasset://textures/glow.png", Color = ColorSequence.new(color), LightEmission = 1, Size = curve({ 0, 5 }, { 1, 9 }), Transparency = curve({ 0, 1 }, { 0.3, 0.75 }, { 1, 1 }), Lifetime = NumberRange.new(0.4), Speed = NumberRange.new(4), Rate = 14 })
	swirl.Enabled, glow.Enabled = true, true
	Fx.ring(root.Position - Vector3.new(0, 3, 0), 7, color, 0.5)
	task.delay(time, function()
		swirl.Enabled, glow.Enabled = false, false
	end)
	Debris:AddItem(at, time + 0.8)
end

function Fx.boom(position, radius, color)
	local floor = floorBelow(position)
	local base = anchor(floor + Vector3.new(0, 1, 0))
	emit(base, 1, { Texture = TEXTURE .. "explosion01_core_main.dds", Color = ColorSequence.new(Fx.CREAM, color), LightEmission = 1, Size = curve({ 0, radius * 0.5 }, { 1, radius * 1.3 }), Transparency = curve({ 0, 0 }, { 1, 1 }), Lifetime = NumberRange.new(0.24), Speed = NumberRange.new(0), Rotation = NumberRange.new(0, 360) })
	emit(base, 14, { Texture = TEXTURE .. "explosion01_smoke_main.dds", Color = ColorSequence.new(rgb(255, 210, 160), rgb(120, 96, 90)), LightInfluence = 0.4, Size = curve({ 0, 1.5 }, { 1, radius * 0.65 }), Transparency = curve({ 0, 0.3 }, { 0.5, 0.6 }, { 1, 1 }), Lifetime = NumberRange.new(0.5, 1), Speed = NumberRange.new(8, 20), Drag = 4, SpreadAngle = Vector2.new(80, 80), Rotation = NumberRange.new(0, 360), EmissionDirection = Enum.NormalId.Top })
	emit(base, 26, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(Fx.CREAM, color), LightEmission = 1, Size = curve({ 0, 0.7 }, { 1, 0 }), Squash = curve({ 0, 2 }, { 1, 0 }), Orientation = Enum.ParticleOrientation.VelocityParallel, Lifetime = NumberRange.new(0.3, 0.7), Speed = NumberRange.new(24, 60), Drag = 3, Acceleration = Vector3.new(0, -60, 0), SpreadAngle = Vector2.new(75, 75), EmissionDirection = Enum.NormalId.Top })
	Fx.ring(floor, radius, color, 0.4)
	Fx.light(floor + Vector3.new(0, 3, 0), color, radius * 3, 7, 0.35)
end

---------------------------------------------------------------- 잔상과 분신

-- 색만 남긴 부품 틀. 한 번 만들어 두고 베껴 쓴다
local molds = setmetatable({}, { __mode = "k" })
local function ghostPart(item, color)
	local mold = molds[item]
	if not mold then
		mold = item:Clone()
		for _, child in mold:GetChildren() do
			if child:IsA("SpecialMesh") then
				child.TextureId = ""
			else
				child:Destroy()
			end
		end
		if mold:IsA("MeshPart") then
			mold.TextureID = ""
		end
		mold.Anchored, mold.CanCollide, mold.CanQuery, mold.CanTouch, mold.CastShadow = true, false, false, false, false
		mold.Material, mold.LocalTransparencyModifier = Enum.Material.Neon, 0
		molds[item] = mold
	end
	local copy = mold:Clone()
	copy.Color, copy.CFrame, copy.Size = color, item.CFrame, item.Size
	local mesh = copy:FindFirstChildOfClass("SpecialMesh")
	if mesh then
		mesh.VertexColor = Vector3.new(color.R, color.G, color.B) * 1.4
	end
	return copy
end

function Fx.afterimage(character, color, life, transparency)
	for _, item in character:GetDescendants() do
		if item:IsA("BasePart") and item.Name ~= "HumanoidRootPart" and item.Transparency < 0.9 and not item:FindFirstChildOfClass("WrapLayer") then
			local copy = ghostPart(item, color)
			copy.Transparency = transparency or 0.55
			copy.Parent = folder
			tween(copy, life or 0.3, { Transparency = 1 })
			Debris:AddItem(copy, (life or 0.3) + 0.02)
		end
	end
end

-- 움직이는 동안 잔상을 줄줄이 남긴다
function Fx.trailOf(character, time, color, every, life)
	task.spawn(function()
		local stop = os.clock() + time
		while os.clock() < stop and character.Parent do
			Fx.afterimage(character, color, life or 0.26, 0.6)
			task.wait(every or 0.05)
		end
	end)
end

-- 자세를 마음대로 잡을 수 있는 인형. 분신, 기술표 미리 보기, 컷인에 쓴다
function Fx.puppet(character, parent)
	local geometry = Rig.bind(character)
	if not geometry then
		return nil
	end
	local was = character.Archivable
	character.Archivable = true
	local model = character:Clone()
	character.Archivable = was
	if not model then
		return nil
	end
	model.Name = "Puppet"
	local extra = {}
	for _, item in model:GetDescendants() do
		if item:IsA("Accessory") then
			local handle = item:FindFirstChild("Handle")
			local rigid = handle and handle:FindFirstChildOfClass("RigidConstraint")
			if rigid and rigid.Attachment0 and rigid.Attachment1 then
				local mine, host = rigid.Attachment0, rigid.Attachment1
				if mine.Parent ~= handle then
					mine, host = host, mine
				end
				extra[handle] = { host.Parent.Name, host.CFrame * mine.CFrame:Inverse() }
			end
			local weld = handle and handle:FindFirstChildOfClass("Weld")
			if weld and weld.Part0 and weld.Part1 then
				local mine = weld.Part0 == handle
				extra[handle] = { if mine then weld.Part1.Name else weld.Part0.Name, if mine then weld.C1 * weld.C0:Inverse() else weld.C0 * weld.C1:Inverse() }
			end
		end
	end
	for _, item in model:GetDescendants() do
		if item:IsA("LuaSourceContainer") or item:IsA("JointInstance") or item:IsA("Constraint") or item:IsA("WeldConstraint") or item:IsA("Attachment") or item:IsA("Trail") or item:IsA("ParticleEmitter") or item:IsA("Sound") or item:IsA("Animator") or item:IsA("Highlight") or item:IsA("ForceField") or item:IsA("BillboardGui") then
			item:Destroy()
		end
	end
	local body = {}
	for _, item in model:GetDescendants() do
		if item:IsA("BasePart") then
			item.Anchored, item.CanCollide, item.CanQuery, item.CanTouch, item.CastShadow = true, false, false, false, false
			item.LocalTransparencyModifier = 0
			if item.Parent == model then
				body[item.Name] = item
			end
		elseif item:IsA("Humanoid") then
			item.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
			item.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
			item.RequiresNeck, item.BreakJointsOnDeath, item.EvaluateStateMachine = false, false, false
		end
	end
	model.Parent = parent or folder
	local solved = {}
	local puppet = { model = model }
	function puppet.pose(pose, root)
		local parts = Rig.place(geometry, Rig.solve(geometry, if typeof(pose) == "string" then Clips.Poses[pose] else pose, solved), root)
		for name, cf in parts do
			local item = body[name]
			if item then
				item.CFrame = cf
			end
		end
		for handle, data in extra do
			local host = parts[data[1]]
			if host then
				handle.CFrame = host * data[2]
			end
		end
	end
	function puppet.fade(value)
		for _, item in model:GetDescendants() do
			if (item:IsA("BasePart") and item.Name ~= "HumanoidRootPart") or item:IsA("Decal") then
				item.Transparency = value
			end
		end
	end
	function puppet.destroy()
		model:Destroy()
	end
	return puppet
end

---------------------------------------------------------------- 화면 연출

local screenLines = {}
local lineGui = Instance.new("ScreenGui")
lineGui.Name, lineGui.ResetOnSpawn, lineGui.IgnoreGuiInset, lineGui.DisplayOrder, lineGui.Enabled = "BrawlLines", false, true, 0, false
lineGui.Parent = overlay.Parent
for i = 1, 34 do
	local line = Instance.new("Frame")
	line.AnchorPoint, line.BorderSizePixel, line.BackgroundColor3 = Vector2.new(1, 0.5), 0, Color3.new(1, 1, 1)
	line.Parent = lineGui
	local fade = Instance.new("UIGradient")
	fade.Transparency = curve({ 0, 1 }, { 1, 0 })
	fade.Parent = line
	screenLines[i] = line
end
local linesTill, linesPower = 0, 1
-- 가운데로 모이는 속도선
function Fx.speedLines(time, power, color)
	linesTill, linesPower = math.max(linesTill, os.clock() + time), power or 1
	for _, line in screenLines do
		line.BackgroundColor3 = color or Color3.new(1, 1, 1)
	end
end
local lastLines = 0
RunService:BindToRenderStep("BrawlLines", Enum.RenderPriority.Camera.Value + 3, function()
	local now = os.clock()
	local on = now < linesTill
	lineGui.Enabled = on
	if not on or now - lastLines < 0.035 then
		return
	end
	lastLines = now
	local size = workspace.CurrentCamera.ViewportSize
	for i, line in screenLines do
		local angle = (i + math.random() * 0.9) / #screenLines * math.pi * 2
		local far = Vector2.new(math.cos(angle) * size.X * 0.74, math.sin(angle) * size.Y * 0.74)
		line.Position = UDim2.fromOffset(size.X / 2 + far.X, size.Y / 2 + far.Y)
		line.Rotation = math.deg(angle)
		line.Size = UDim2.fromOffset(size.X * (0.12 + math.random() * 0.2) * linesPower, 1.5 + math.random() * 4.5)
		line.BackgroundTransparency = 0.25 + math.random() * 0.5
	end
end)

-- 강한 한 방: 화면이 순간 흑백으로 갈라진다
function Fx.impactFrame(time)
	local tint = Instance.new("ColorCorrectionEffect")
	tint.Saturation, tint.Contrast, tint.Brightness = -1, 1.6, 0.12
	tint.Parent = Lighting
	Debris:AddItem(tint, time or 0.06)
end

---------------------------------------------------------------- 새 기술 효과

local function neon(size, cf, color, transparency)
	return part({ Material = Enum.Material.Neon, Color = color, Size = size, CFrame = cf, Transparency = transparency or 0 })
end
Fx.neon, Fx.part, Fx.tween, Fx.emit, Fx.anchor, Fx.curve = neon, part, tween, emit, anchor, curve

-- 두 점을 잇는 빛줄기
local function streak(a, b, width, color, life)
	local item = neon(Vector3.new(width, width, (b - a).Magnitude + width * 0.5), CFrame.lookAt((a + b) / 2, b), color)
	tween(item, life, { Size = Vector3.new(0.02, 0.02, item.Size.Z), Transparency = 0.4 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
	Debris:AddItem(item, life)
end

function Fx.bolt(position, height)
	local floor = floorBelow(position)
	local from = floor + Vector3.new(math.random(-14, 14), height or 90, math.random(-14, 14))
	local steps, last = 11, from
	for i = 1, steps do
		local alpha = i / steps
		local spread = (1 - alpha) * 5 + 1
		local at = if i == steps then floor else from:Lerp(floor, alpha) + Vector3.new(math.random() - 0.5, 0, math.random() - 0.5) * spread * 2
		streak(last, at, 0.75, Color3.fromRGB(236, 244, 255), 0.2)
		streak(last, at, 1.9, Color3.fromRGB(126, 160, 255), 0.12)
		if i > 4 and i % 3 == 0 then
			local tip = at + Vector3.new(math.random(-9, 9), -math.random(4, 9), math.random(-9, 9))
			streak(at, at:Lerp(tip, 0.5) + Vector3.new(math.random() - 0.5, 0, math.random() - 0.5) * 2, 0.35, Color3.fromRGB(190, 210, 255), 0.16)
			streak(at:Lerp(tip, 0.5), tip, 0.25, Color3.fromRGB(190, 210, 255), 0.16)
		end
		last = at
	end
	local base = anchor(floor + Vector3.new(0, 0.6, 0))
	emit(base, 1, { Texture = "rbxasset://textures/glow.png", Color = ColorSequence.new(Color3.fromRGB(210, 226, 255)), LightEmission = 1, ZOffset = 2, Size = curve({ 0, 16 }, { 1, 5 }), Transparency = curve({ 0, 0 }, { 1, 1 }), Lifetime = NumberRange.new(0.2), Speed = NumberRange.new(0) })
	emit(base, 24, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(Color3.new(1, 1, 1), Color3.fromRGB(120, 160, 255)), LightEmission = 1, Size = curve({ 0, 0.8 }, { 1, 0 }), Squash = curve({ 0, 2.4 }, { 1, 0 }), Orientation = Enum.ParticleOrientation.VelocityParallel, Lifetime = NumberRange.new(0.2, 0.55), Speed = NumberRange.new(26, 62), Drag = 4, Acceleration = Vector3.new(0, -60, 0), SpreadAngle = Vector2.new(80, 80), EmissionDirection = Enum.NormalId.Top })
	Fx.ring(floor, 9, Color3.fromRGB(170, 200, 255), 0.35)
	Fx.crack(floor, 6, Color3.fromRGB(150, 190, 255), 0.9)
	Fx.light(floor + Vector3.new(0, 5, 0), Color3.fromRGB(190, 210, 255), 30, 5, 0.22)
end

-- 바닥에 빛나는 금이 간다
function Fx.crack(floor, radius, color, life)
	local arms = math.clamp(math.floor(radius * 0.9), 5, 13)
	for i = 1, arms do
		local angle = (i + math.random() * 0.5) / arms * math.pi * 2
		local at, reach = floor + Vector3.new(0, 0.09, 0), 0
		local goal = radius * (0.6 + math.random() * 0.5)
		while reach < goal do
			local step = math.min(goal - reach, radius * (0.16 + math.random() * 0.14)) + 0.05
			angle += (math.random() - 0.5) * 0.9
			local after = at + Vector3.new(math.cos(angle), 0, math.sin(angle)) * step
			local width = 0.42 * (1 - reach / goal) * math.min(1.6, radius / 8) + 0.07
			local line = neon(Vector3.new(width, 0.06, step + width * 0.6), CFrame.lookAt((at + after) / 2, after), color)
			tween(line, life * 0.6, { Transparency = 1, Size = Vector3.new(0.02, 0.06, step) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, life * 0.4)
			Debris:AddItem(line, life + 0.02)
			at, reach = after, reach + step
		end
	end
end

-- 돌과 나무 조각이 떠오른다
function Fx.floatDebris(center, radius, count, time, height)
	local floor = floorBelow(center)
	for i = 1, count do
		task.delay(math.random() * time * 0.6, function()
			local angle, reach = math.random() * math.pi * 2, radius * math.sqrt(math.random())
			local size = 0.4 + math.random() ^ 2 * 1.7
			local start = floor + Vector3.new(math.cos(angle) * reach, -0.4, math.sin(angle) * reach)
			local wood = i % 2 == 0
			local rock = part({ Size = Vector3.new(size, size * (if wood then 0.35 else 0.8), size * (if wood then 2 else 1)), Color = if wood then rgb(126, 84, 56) else rgb(96, 88, 104), Material = if wood then Enum.Material.WoodPlanks else Enum.Material.Slate, CFrame = CFrame.new(start) * CFrame.Angles(math.random() * 6, math.random() * 6, 0) })
			tween(rock, time, { CFrame = CFrame.new(start + Vector3.new(0, height * (0.5 + math.random() * 0.6), 0)) * CFrame.Angles(math.random() * 9, math.random() * 9, math.random() * 9) }, Enum.EasingStyle.Sine, Enum.EasingDirection.In)
			tween(rock, 0.3, { Transparency = 1 }, nil, nil, time - 0.3)
			Debris:AddItem(rock, time + 0.05)
		end)
	end
end

-- 앞으로 달려가며 솟는 돌기둥
function Fx.quake(origin, direction, speed, reach)
	local side = Vector3.new(-direction.Z, 0, direction.X)
	Fx.crack(floorBelow(origin), 7, Fx.HOT, 0.9)
	for i = 1, math.floor(reach / 3.4) do
		task.delay(i * 3.4 / speed, function()
			local middle = origin + direction * i * 3.4
			local floor, water = floorBelow(middle)
			if water then
				if i % 2 == 0 then
					Fx.splash(floor, 0.9)
				end
				return
			end
			Fx.dust(floor, 5, 1.1)
			for n = 1, 3 do
				local big = n == 1
				local height = if big then 5.5 + math.random() * 2.5 else 2.4 + math.random() * 2
				local width = if big then 2.3 else 1.4
				local spot = floor + side * (if big then 0 else (n * 2 - 5) * 1.9) + direction * (math.random() - 0.5) * 2
				local lean = CFrame.new(spot) * CFrame.lookAt(Vector3.zero, direction).Rotation * CFrame.Angles(-0.35 - math.random() * 0.3, math.random() * 0.6, (math.random() - 0.5) * 0.7)
				local spike = part({ Size = Vector3.new(width, height, width), Color = rgb(112, 92, 84):Lerp(rgb(160, 130, 108), math.random()), Material = Enum.Material.Slate, CFrame = lean * CFrame.new(0, -height * 0.7, 0) })
				local tip = part({ Shape = Enum.PartType.CornerWedge, Size = Vector3.new(width, width * 1.3, width), Color = spike.Color, Material = Enum.Material.Slate, CFrame = lean * CFrame.new(0, -height * 0.2 + width * 0.65, 0) })
				local up = height * 0.62
				tween(spike, 0.13, { CFrame = spike.CFrame * CFrame.new(0, up, 0) }, Enum.EasingStyle.Back)
				tween(tip, 0.13, { CFrame = tip.CFrame * CFrame.new(0, up, 0) }, Enum.EasingStyle.Back)
				tween(spike, 0.3, { CFrame = spike.CFrame * CFrame.new(0, -1, 0) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0.7)
				tween(tip, 0.3, { CFrame = tip.CFrame * CFrame.new(0, -1, 0) }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0.7)
				Debris:AddItem(spike, 1)
				Debris:AddItem(tip, 1)
			end
			if i % 2 == 1 then
				Fx.light(floor + Vector3.new(0, 2, 0), Fx.HOT, 14, 4, 0.3)
			end
		end)
	end
end

-- 물기둥: 나선으로 도는 빛 꼬리를 층층이 쌓는다
function Fx.twister(center, time)
	local floor = floorBelow(center)
	local tall = 34
	local base = anchor(floor + Vector3.new(0, 0.5, 0), time + 1.2)
	local mist = emit(base, 0, { Texture = TEXTURE .. "smoke_main.dds", Color = ColorSequence.new(rgb(150, 214, 246), rgb(58, 140, 214)), LightInfluence = 0.5, LightEmission = 0, Size = curve({ 0, 2 }, { 1, 6 }), Transparency = curve({ 0, 0.6 }, { 0.6, 0.8 }, { 1, 1 }), Lifetime = NumberRange.new(0.7, 1.1), Speed = NumberRange.new(26, 40), Rate = 60, SpreadAngle = Vector2.new(13, 13), Rotation = NumberRange.new(0, 360), RotSpeed = NumberRange.new(200, 380), EmissionDirection = Enum.NormalId.Top })
	local spray = emit(base, 0, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(rgb(240, 252, 255)), LightEmission = 0.7, Size = curve({ 0, 0.55 }, { 1, 0 }), Lifetime = NumberRange.new(0.5, 1), Speed = NumberRange.new(26, 52), Rate = 130, SpreadAngle = Vector2.new(34, 34), Acceleration = Vector3.new(0, -34, 0), EmissionDirection = Enum.NormalId.Top })
	mist.Enabled, spray.Enabled = true, true
	local riders = {}
	for i = 1, 30 do
		local rider = part({ Transparency = 1, Size = Vector3.one * 0.2, Position = floor })
		local a, b = Instance.new("Attachment"), Instance.new("Attachment")
		local width = 0.16 + (i % 5) * 0.13
		a.Position, b.Position = Vector3.new(0, width, 0), Vector3.new(0, -width, 0)
		a.Parent, b.Parent = rider, rider
		local trail = Instance.new("Trail")
		trail.Attachment0, trail.Attachment1, trail.Lifetime, trail.LightEmission, trail.LightInfluence = a, b, 0.42, 0.55, 0.1
		trail.FaceCamera, trail.MinLength = true, 0.3
		trail.Color = ColorSequence.new(if i % 3 == 0 then rgb(255, 255, 255) else rgb(104, 210, 250), rgb(40, 120, 214))
		trail.Transparency, trail.WidthScale = curve({ 0, 0.15 }, { 1, 1 }), curve({ 0, 1 }, { 1, 0.4 })
		trail.Parent = rider
		riders[i] = { part = rider, trail = trail, angle = i * 2.4, height = (i / 30) * tall, spin = 12 + (i % 4) * 1.8 }
	end
	local start = os.clock()
	local connection
	connection = RunService.Heartbeat:Connect(function(dt)
		local age = os.clock() - start
		if age > time + 0.4 then
			connection:Disconnect()
			for _, rider in riders do
				rider.part:Destroy()
			end
			return
		end
		local grow = math.clamp(age / 0.3, 0, 1) * (1 + math.max(0, age - time) * 3)
		for _, rider in riders do
			rider.angle += rider.spin * dt
			rider.height += dt * 17
			if rider.height > tall then
				-- 꼭대기에서 바닥으로 돌아갈 때 꼬리가 이어지지 않게 지운다
				rider.height -= tall
				rider.fresh = 2
			end
			local wide = (2 + rider.height * 0.3) * grow
			rider.part.CFrame = CFrame.new(floor + Vector3.new(math.cos(rider.angle) * wide + math.sin(age * 3 + rider.height * 0.12) * 1.4, rider.height, math.sin(rider.angle) * wide))
			if rider.fresh then
				rider.trail:Clear()
				rider.fresh = if rider.fresh > 1 then rider.fresh - 1 else nil
			end
		end
	end)
	for i = 0, 4 do
		task.delay(i * time / 5, Fx.ring, floor, 21 - i * 3, Fx.AQUA, 0.5)
	end
	Fx.splash(Vector3.new(center.X, 0, center.Z), 1.6)
	task.delay(time, function()
		mist.Enabled, spray.Enabled = false, false
		Fx.boom(center, 16, Fx.AQUA)
	end)
end

-- 분신: 사방에서 튀어나와 때리고 사라진다. actions = { 자세 이름 }
function Fx.clone(character, from, to, poseName, color, windup)
	local puppet = Fx.puppet(character)
	if not puppet then
		return
	end
	local glow = Instance.new("Highlight")
	glow.FillColor, glow.OutlineColor, glow.FillTransparency, glow.OutlineTransparency, glow.DepthMode = rgb(26, 14, 56), color, 0.12, 0, Enum.HighlightDepthMode.Occluded
	glow.Parent = puppet.model
	local aimed = CFrame.lookAt(from, Vector3.new(to.X, from.Y, to.Z))
	puppet.pose("DashLoad", aimed)
	Fx.dust(from, 4, 1)
	local start, hitAt = os.clock(), windup or 0.12
	local stop = (from - Vector3.new(to.X, from.Y, to.Z)).Unit * 3.2 + Vector3.new(to.X, from.Y, to.Z)
	local connection, struck = nil, false
	connection = RunService.RenderStepped:Connect(function()
		local age = os.clock() - start
		if age < hitAt then
			puppet.pose("DashLoad", aimed)
		elseif age < hitAt + 0.42 then
			local alpha = math.clamp((age - hitAt) / 0.08, 0, 1)
			puppet.pose(poseName, aimed.Rotation + aimed.Position:Lerp(stop, alpha))
			if not struck then
				struck = true
				Fx.slash(aimed.Rotation + stop, 5, -70, 70, color, 0.4)
			end
			if age > hitAt + 0.22 then
				local fade = (age - hitAt - 0.22) / 0.2
				puppet.fade(math.clamp(fade, 0, 1))
				glow.FillTransparency, glow.OutlineTransparency = 0.12 + fade * 0.88, math.clamp(fade, 0, 1)
			end
		else
			connection:Disconnect()
			puppet.destroy()
		end
	end)
end

-- 각성: 몸을 감싸는 불꽃. 끄는 함수를 돌려준다
function Fx.awaken(character, time)
	local root = character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	local floor = floorBelow(root.Position)
	Fx.boom(root.Position, 13, Fx.WARM)
	Fx.crack(floor, 11, Fx.WARM, 1.6)
	Fx.floatDebris(root.Position, 9, 14, 1.2, 9)
	local glow = Instance.new("Highlight")
	glow.Name = "Awake"
	glow.FillColor, glow.OutlineColor, glow.FillTransparency, glow.OutlineTransparency, glow.DepthMode = Fx.WARM, rgb(255, 226, 140), 0.82, 0.05, Enum.HighlightDepthMode.Occluded
	glow.Adornee, glow.Parent = character, folder
	local at = Instance.new("Attachment")
	at.Position = Vector3.new(0, -2.4, 0)
	at.Parent = root
	local flame = emit(at, 0, { Texture = TEXTURE .. "fire_main.dds", Color = ColorSequence.new(rgb(255, 244, 196), rgb(255, 122, 40)), LightEmission = 1, LightInfluence = 0, Size = curve({ 0, 2.6 }, { 0.4, 3.2 }, { 1, 0.3 }), Transparency = curve({ 0, 1 }, { 0.15, 0.62 }, { 0.6, 0.8 }, { 1, 1 }), Lifetime = NumberRange.new(0.35, 0.6), Speed = NumberRange.new(9, 16), Rate = 60, SpreadAngle = Vector2.new(16, 16), Rotation = NumberRange.new(-20, 20), EmissionDirection = Enum.NormalId.Top })
	local sparks = emit(at, 0, { Texture = TEXTURE .. "sparkles_main.dds", Color = ColorSequence.new(rgb(255, 250, 220), Fx.HOT), LightEmission = 1, Size = curve({ 0, 0.5 }, { 1, 0 }), Lifetime = NumberRange.new(0.4, 0.9), Speed = NumberRange.new(10, 22), Rate = 40, SpreadAngle = Vector2.new(30, 30), EmissionDirection = Enum.NormalId.Top })
	local lamp = Instance.new("PointLight")
	lamp.Color, lamp.Range, lamp.Brightness = Fx.WARM, 18, 2.2
	lamp.Parent = at
	flame.Enabled, sparks.Enabled = true, true
	task.delay(time, function()
		flame.Enabled, sparks.Enabled = false, false
		tween(glow, 0.4, { FillTransparency = 1, OutlineTransparency = 1 })
		tween(lamp, 0.4, { Brightness = 0 })
	end)
	Debris:AddItem(glow, time + 0.5)
	Debris:AddItem(at, time + 1)
end

return Fx
