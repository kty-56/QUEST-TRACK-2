-- 필살기 "우주 종말권" 장면(클라이언트).
-- 기를 모은다 → 하늘로 솟는다 → 블랙홀이 행성을 삼킨다 → 주먹에 움켜쥔다 → 내리꽂는다 → 빅뱅
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local Debris = game:GetService("Debris")

local Config = require(script.Parent.Config)
local Fx = require(script.Parent.Fx)
local Motion = require(script.Parent.Motion)
local Sound = require(script.Parent.Sound)
local Hud = require(script.Parent.Hud)

local Cinema = { playing = false, mine = false }
local rgb = Color3.fromRGB
local UP = Vector3.yAxis
local AHEAD, RIGHT = Vector3.new(0, 0, -1), Vector3.new(1, 0, 0) -- 호수 쪽을 본다
local VIOLET, GOLD, ICE = rgb(150, 96, 255), rgb(255, 196, 96), rgb(130, 214, 255)
local RISE, HIT, FINISH = Config.CINEMA.rise, Config.CINEMA.hit, Config.CINEMA.finish
local GRAB, DIVE, HERO = HIT - 0.85, HIT - 0.26, HIT + 1.15

local function ease(value)
	value = math.clamp(value, 0, 1)
	return value * value * (3 - 2 * value)
end
local function span(t, from, to)
	return math.clamp((t - from) / (to - from), 0, 1)
end

---------------------------------------------------------------- 하늘을 우주로

local saved
local function space(on)
	if on and not saved then
		saved = { values = {}, hidden = {} }
		for _, key in { "ClockTime", "Brightness", "Ambient", "OutdoorAmbient", "ExposureCompensation", "EnvironmentDiffuseScale", "EnvironmentSpecularScale" } do
			saved.values[key] = Lighting[key]
		end
		for _, item in Lighting:GetChildren() do
			if item:IsA("Sky") or item:IsA("Atmosphere") then
				table.insert(saved.hidden, item)
				item.Parent = nil
			elseif item:IsA("SunRaysEffect") or item:IsA("DepthOfFieldEffect") or item.Name == "Color" then
				item.Enabled = false
			end
		end
		local sky = Instance.new("Sky")
		sky.Name, sky.StarCount, sky.CelestialBodiesShown = "BrawlSpace", 5000, true
		sky.MoonAngularSize, sky.SunAngularSize = 0, 0
		sky.Parent = Lighting
		local clouds = workspace.Terrain:FindFirstChildOfClass("Clouds")
		if clouds then
			saved.clouds = { clouds, clouds.Cover, clouds.Density }
			clouds.Cover, clouds.Density = 0.6, 0.55
		end
		local tint = Instance.new("ColorCorrectionEffect")
		tint.Name, tint.TintColor, tint.Contrast, tint.Saturation = "BrawlSpaceTint", rgb(226, 214, 255), 0.16, 0.12
		tint.Parent = Lighting
		Lighting.ClockTime, Lighting.Brightness = 0, 1.2
		Lighting.Ambient, Lighting.OutdoorAmbient = rgb(92, 74, 150), rgb(84, 70, 140)
		Lighting.ExposureCompensation, Lighting.EnvironmentDiffuseScale, Lighting.EnvironmentSpecularScale = 0.1, 0.2, 0.4
	elseif not on and saved then
		for key, value in saved.values do
			Lighting[key] = value
		end
		if saved.clouds then
			saved.clouds[1].Cover, saved.clouds[1].Density = saved.clouds[2], saved.clouds[3]
		end
		for _, item in saved.hidden do
			item.Parent = Lighting
		end
		for _, item in Lighting:GetChildren() do
			if item.Name == "BrawlSpace" or item.Name == "BrawlSpaceTint" then
				item:Destroy()
			elseif item:IsA("SunRaysEffect") or item:IsA("DepthOfFieldEffect") or item.Name == "Color" then
				item.Enabled = true
			end
		end
		saved = nil
	end
end

---------------------------------------------------------------- 빛 덩어리와 고리

local function board(position, size, brightness)
	local holder = Fx.part({ Transparency = 1, Size = Vector3.one * 0.2, Position = position })
	local gui = Instance.new("BillboardGui")
	gui.Size, gui.LightInfluence, gui.Brightness, gui.MaxDistance = UDim2.fromScale(size, size), 0, brightness or 2, 0
	gui.Adornee, gui.Parent = holder, holder
	return holder, gui
end

local function glow(position, size, color, transparency, brightness)
	local holder, gui = board(position, size, brightness)
	local image = Instance.new("ImageLabel")
	image.Size, image.BackgroundTransparency, image.Image = UDim2.fromScale(1, 1), 1, "rbxasset://textures/glow.png"
	image.ImageColor3, image.ImageTransparency = color, transparency or 0
	image.Parent = gui
	return holder, gui, image
end

local function circle(parent, scale, color, thickness)
	local ring = Instance.new("Frame")
	ring.AnchorPoint, ring.Position, ring.Size, ring.BackgroundTransparency = Vector2.new(0.5, 0.5), UDim2.fromScale(0.5, 0.5), UDim2.fromScale(scale, scale), 1
	ring.Parent = parent
	local corner = Instance.new("UICorner")
	corner.CornerRadius, corner.Parent = UDim.new(0.5, 0), ring
	local stroke = Instance.new("UIStroke")
	stroke.Color, stroke.Thickness, stroke.Parent = color, thickness, ring
	return ring, stroke
end

-- 어느 쪽에서 봐도 매끈한 빛 덩어리
local function orb(position, from, to, color, clear, time, brightness)
	local holder, gui = board(position, from, brightness)
	local disc = Instance.new("Frame")
	disc.Size, disc.BackgroundColor3, disc.BackgroundTransparency, disc.BorderSizePixel = UDim2.fromScale(1, 1), color, clear, 0
	disc.Parent = gui
	local corner = Instance.new("UICorner")
	corner.CornerRadius, corner.Parent = UDim.new(0.5, 0), disc
	Fx.tween(gui, time, { Size = UDim2.fromScale(to, to) }, Enum.EasingStyle.Quart)
	Fx.tween(disc, time * 0.62, { BackgroundTransparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, time * 0.3)
	Debris:AddItem(holder, time + 0.05)
	return holder
end

-- 호수 위로 멀리 퍼지는 고리
local function shockRing(position, radius, color, time, tilt)
	local plate = Fx.part({ Transparency = 1, Size = Vector3.new(6, 0.05, 6), CFrame = CFrame.new(position) * (tilt or CFrame.identity) })
	for _, face in { Enum.NormalId.Top, Enum.NormalId.Bottom } do
		local gui = Instance.new("SurfaceGui")
		gui.Face, gui.LightInfluence, gui.Brightness = face, 0, 4
		gui.SizingMode, gui.CanvasSize = Enum.SurfaceGuiSizingMode.FixedSize, Vector2.new(600, 600)
		gui.Parent = plate
		local _, stroke = circle(gui, 0.92, color, 22)
		Fx.tween(stroke, time, { Thickness = 0, Transparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
	end
	Fx.tween(plate, time, { Size = Vector3.new(radius * 2, 0.05, radius * 2) }, Enum.EasingStyle.Quart)
	Debris:AddItem(plate, time + 0.05)
end

---------------------------------------------------------------- 블랙홀

local DISK = { { 0.46, rgb(255, 250, 232), 20 }, { 0.54, rgb(255, 224, 160), 24 }, { 0.64, rgb(255, 168, 82), 26 }, { 0.74, rgb(255, 98, 66), 22 }, { 0.84, rgb(200, 70, 160), 18 }, { 0.94, rgb(120, 84, 255), 12 } }
local function blackHole(center)
	local hole = { center = center, radius = 0.1, items = {} }
	local core = Fx.part({ Shape = Enum.PartType.Ball, Material = Enum.Material.Neon, Color = Color3.new(0, 0, 0), Size = Vector3.one, Position = center })
	local haloHolder, haloGui, haloImage = glow(center, 1, rgb(255, 140, 90), 0.25, 3)
	local farHolder, farGui = glow(center, 1, VIOLET, 0.45, 2)
	local rimHolder, rimGui = board(center, 1, 5)
	local _, rim = circle(rimGui, 0.9, rgb(255, 236, 200), 6)
	local plate = Fx.part({ Transparency = 1, Size = Vector3.new(1, 0.05, 1), Position = center })
	local spins = {}
	for _, face in { Enum.NormalId.Top, Enum.NormalId.Bottom } do
		local gui = Instance.new("SurfaceGui")
		gui.Face, gui.LightInfluence, gui.Brightness = face, 0, 4
		gui.SizingMode, gui.CanvasSize = Enum.SurfaceGuiSizingMode.FixedSize, Vector2.new(800, 800)
		gui.Parent = plate
		for i, data in DISK do
			local _, stroke = circle(gui, data[1], data[2], data[3])
			local swirl = Instance.new("UIGradient")
			swirl.Transparency = Fx.curve({ 0, 0 }, { 0.35, 0.25 }, { 0.6, 0.85 }, { 0.8, 0.4 }, { 1, 0 })
			swirl.Parent = stroke
			table.insert(spins, { swirl, 420 - i * 45, i * 50 })
		end
	end
	hole.items = { core, haloHolder, farHolder, rimHolder, plate }
	function hole.update(t)
		local r = hole.radius
		core.Size = Vector3.one * math.max(0.05, r * 2)
		haloGui.Size = UDim2.fromScale(r * 7.5, r * 7.5)
		farGui.Size = UDim2.fromScale(r * 15, r * 15)
		rimGui.Size = UDim2.fromScale(r * 2.42, r * 2.42)
		rim.Thickness = math.clamp(rimGui.AbsoluteSize.X * 0.028, 1, 26)
		haloImage.ImageTransparency = 0.2 + math.sin(t * 13) * 0.07
		plate.Size = Vector3.new(r * 6.6, 0.05, r * 6.6)
		plate.CFrame = CFrame.new(hole.center) * CFrame.Angles(math.rad(17), t * 0.4, math.rad(12))
		for _, spin in spins do
			spin[1].Rotation = t * spin[2] + spin[3]
		end
		for _, item in { core, haloHolder, farHolder, rimHolder } do
			item.Position = hole.center
		end
	end
	function hole.destroy()
		for _, item in hole.items do
			item:Destroy()
		end
	end
	return hole
end

-- 블랙홀로 빨려 드는 별빛과 행성
local function infall(hole)
	local riders = {}
	for i = 1, 34 do
		local rider = Fx.part({ Transparency = 1, Size = Vector3.one * 0.2, Position = hole.center + Vector3.new(0, 400, 0) })
		local a, b = Instance.new("Attachment"), Instance.new("Attachment")
		local width = 0.35 + math.random() * 1.1
		a.Position, b.Position = UP * width, UP * -width
		a.Parent, b.Parent = rider, rider
		local trail = Instance.new("Trail")
		trail.Attachment0, trail.Attachment1, trail.Lifetime, trail.LightEmission, trail.LightInfluence, trail.FaceCamera = a, b, 0.45, 1, 0, true
		trail.Color = ColorSequence.new(({ rgb(255, 236, 200), GOLD, ICE, rgb(214, 160, 255) })[i % 4 + 1], VIOLET)
		trail.Transparency, trail.WidthScale = Fx.curve({ 0, 0.1 }, { 1, 1 }), Fx.curve({ 0, 1 }, { 1, 0.1 })
		trail.Parent = rider
		riders[i] = { part = rider, trail = trail, angle = math.random() * 6.3, far = 60 + math.random() * 130, tilt = CFrame.Angles(math.rad(17) + (math.random() - 0.5) * 0.9, 0, math.rad(12) + (math.random() - 0.5) * 0.9), speed = 1.6 + math.random() * 1.6 }
	end
	local planets = {}
	for i, data in { { 46, Enum.Material.CrackedLava, rgb(255, 128, 84), 250, 0.2 }, { 34, Enum.Material.Glacier, rgb(120, 214, 255), 215, 2.4 }, { 26, Enum.Material.Sandstone, rgb(255, 206, 130), 180, 4.3 }, { 18, Enum.Material.Neon, rgb(190, 120, 255), 150, 5.5 } } do
		local ball = Fx.part({ Shape = Enum.PartType.Ball, Material = data[2], Color = data[3], Size = Vector3.one * data[1], Position = hole.center + Vector3.new(0, 500, 0) })
		local lamp = Instance.new("PointLight")
		lamp.Color, lamp.Range, lamp.Brightness = data[3], 60, 3
		lamp.Parent = ball
		planets[i] = { part = ball, size = data[1], far = data[4], angle = data[5] }
	end
	local out = {}
	function out.update(dt, power)
		for _, rider in riders do
			rider.angle += dt * rider.speed * (1 + 60 / math.max(rider.far, 12))
			rider.far -= dt * (45 + 2600 / math.max(rider.far, 16)) * power
			if rider.far < hole.radius then
				rider.far, rider.angle = 110 + math.random() * 90, math.random() * 6.3
				rider.trail:Clear()
			end
			rider.part.Position = hole.center + rider.tilt * Vector3.new(math.cos(rider.angle) * rider.far, 0, math.sin(rider.angle) * rider.far)
		end
		for _, planet in planets do
			planet.angle += dt * (0.5 + 34 / math.max(planet.far, 20))
			planet.far = math.max(0, planet.far - dt * (16 + 1500 / math.max(planet.far, 24)) * power)
			local shrink = math.clamp((planet.far - hole.radius * 0.6) / 50, 0.02, 1)
			planet.part.Size = Vector3.one * planet.size * shrink
			planet.part.CFrame = CFrame.new(hole.center + CFrame.Angles(math.rad(17), 0, math.rad(12)) * Vector3.new(math.cos(planet.angle) * planet.far, math.sin(planet.angle * 2) * 5, math.sin(planet.angle) * planet.far)) * CFrame.Angles(planet.angle, planet.angle * 1.4, 0)
		end
	end
	function out.destroy()
		for _, rider in riders do
			rider.part:Destroy()
		end
		for _, planet in planets do
			planet.part:Destroy()
		end
	end
	return out
end

---------------------------------------------------------------- 빅뱅

local function bigBang(base, floor)
	Fx.crack(floor, 34, rgb(255, 214, 140), 2.2)
	-- 겹겹이 부푸는 빛
	for i, data in { { 230, VIOLET, 0.72, 1.45, 2 }, { 196, rgb(214, 96, 255), 0.55, 1.35, 2.5 }, { 164, rgb(255, 120, 90), 0.4, 1.2, 3 }, { 138, rgb(255, 196, 110), 0.2, 1.1, 4 }, { 108, rgb(255, 253, 244), 0, 1, 6 } } do
		orb(base + UP * (2 + i * 0.1), 6, data[1], data[2], data[3], data[4], data[5])
	end
	local shell = Fx.part({ Shape = Enum.PartType.Ball, Material = Enum.Material.ForceField, Color = ICE, Size = Vector3.one * 8, Position = base })
	Fx.tween(shell, 1.5, { Size = Vector3.one * 330, Transparency = 1 }, Enum.EasingStyle.Quart)
	Debris:AddItem(shell, 1.55)
	-- 하늘 끝까지 솟는 기둥
	for _, data in { { 26, rgb(255, 255, 250), 0 }, { 46, rgb(255, 180, 104), 0.55 }, { 74, VIOLET, 0.76 } } do
		local column = Fx.part({ Shape = Enum.PartType.Cylinder, Material = Enum.Material.Neon, Color = data[2], Transparency = data[3], Size = Vector3.new(700, 2, 2), CFrame = CFrame.new(floor + UP * 340) * CFrame.Angles(0, 0, math.pi / 2) })
		Fx.tween(column, 0.16, { Size = Vector3.new(700, data[1], data[1]) }, Enum.EasingStyle.Back)
		Fx.tween(column, 0.85, { Size = Vector3.new(700, 0.1, 0.1), Transparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0.35)
		Debris:AddItem(column, 1.25)
	end
	for i = 1, 30 do
		-- 사방으로 뻗는 빛살
		local way = CFrame.Angles(0, i / 30 * math.pi * 2 + math.random() * 0.2, 0) * CFrame.Angles(math.random() * 1.2, 0, 0)
		local length = 70 + math.random() * 90
		local ray = Fx.neon(Vector3.new(0.9, 0.9, 6), CFrame.new(base) * way * CFrame.new(0, 0, -4), if i % 3 == 0 then ICE elseif i % 3 == 1 then rgb(255, 240, 210) else GOLD, 0.05)
		Fx.tween(ray, 0.45, { Size = Vector3.new(0.7, 0.7, length), CFrame = CFrame.new(base) * way * CFrame.new(0, 0, -length * 0.6) }, Enum.EasingStyle.Quart)
		Fx.tween(ray, 0.6, { Size = Vector3.new(0.02, 0.02, length * 0.8), Transparency = 1 }, nil, nil, 0.35)
		Debris:AddItem(ray, 1)
	end
	for i, data in { { 110, rgb(255, 255, 250), 0.9 }, { 160, GOLD, 1.2 }, { 220, VIOLET, 1.5 } } do
		task.delay((i - 1) * 0.1, shockRing, Vector3.new(base.X, 1.2 + i, base.Z), data[1], data[2], data[3])
	end
	task.delay(0.12, shockRing, base + UP * 26, 150, ICE, 1.3, CFrame.Angles(0.5, 0, 0.3))
	task.delay(0.2, shockRing, base + UP * 40, 170, rgb(255, 150, 200), 1.4, CFrame.Angles(-0.7, 0, -0.5))
	local flareHolder, flareGui, flare = glow(base + UP * 8, 40, rgb(255, 236, 204), 0, 6)
	Fx.tween(flareGui, 0.3, { Size = UDim2.fromScale(420, 420) }, Enum.EasingStyle.Quart)
	Fx.tween(flare, 1.1, { ImageTransparency = 1 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0.15)
	Debris:AddItem(flareHolder, 1.4)
	-- 호수가 벽처럼 일어선다
	for i = 1, 30 do
		task.delay(0.05 + math.random() * 0.35, function()
			local angle = i / 30 * math.pi * 2
			local spot = Vector3.new(math.cos(angle) * 48, 0, -14 + math.sin(angle) * 40)
			if spot.Z < 12 then
				Fx.splash(spot, 2.1 + math.random())
			end
		end)
	end
	-- 불씨가 비처럼 내린다
	local rain = Fx.anchor(CFrame.new(base + UP * 46), 5)
	rain.Size = Vector3.new(130, 1, 110)
	local embers = Fx.emit(rain, 90, { Texture = "rbxasset://textures/particles/sparkles_main.dds", Color = ColorSequence.new(rgb(255, 240, 200), rgb(255, 130, 70)), LightEmission = 1, LightInfluence = 0, Size = Fx.curve({ 0, 0.9 }, { 1, 0 }), Lifetime = NumberRange.new(1.6, 3), Speed = NumberRange.new(6, 18), SpreadAngle = Vector2.new(40, 40), Acceleration = Vector3.new(0, -9, 0), Rate = 90, EmissionDirection = Enum.NormalId.Bottom })
	embers.Enabled = true
	task.delay(1.6, function()
		embers.Enabled = false
	end)
end

---------------------------------------------------------------- 상영

-- mine: 내가 쓴 필살기면 카메라와 몸도 함께 움직인다
function Cinema.play(character, mine, onDone)
	local root = character:FindFirstChild("HumanoidRootPart")
	if not root or Cinema.playing then
		return
	end
	Cinema.playing, Cinema.mine = true, mine
	Fx.overlay.Enabled = false
	local camera = workspace.CurrentCamera
	local oldLook, oldZoom = camera.CFrame.LookVector, (camera.CFrame.Position - root.Position).Magnitude
	local base = root.Position
	local floor = Fx.floorBelow(base)
	base = Vector3.new(base.X, math.max(base.Y - 8, math.min(base.Y, floor.Y + 3.2)), base.Z)
	local start = os.clock()
	local hole, fall, fist, nebula = nil, nil, nil, {}
	local lampHolder = Fx.part({ Transparency = 1, Size = Vector3.one * 0.2, Position = root.Position })
	local lamp = Instance.new("PointLight")
	lamp.Color, lamp.Range, lamp.Brightness, lamp.Shadows = rgb(214, 190, 255), 30, 0, false
	lamp.Parent = lampHolder
	local rim = Instance.new("Highlight")
	rim.FillTransparency, rim.OutlineTransparency, rim.OutlineColor, rim.DepthMode = 1, 1, rgb(206, 180, 255), Enum.HighlightDepthMode.Occluded
	rim.Adornee, rim.Parent = character, lampHolder
	local done = {}
	local function once(name, t, at, action)
		if t >= at and not done[name] then
			done[name] = true
			action()
		end
	end
	local function clear()
		if hole then
			hole.destroy()
			hole = nil
		end
		if fall then
			fall.destroy()
			fall = nil
		end
		if fist then
			fist.destroy()
			fist = nil
		end
		for _, item in nebula do
			item:Destroy()
		end
		nebula = {}
	end

	if mine then
		root.Anchored = true
		camera.CameraType = Enum.CameraType.Scriptable
		Hud.cinema(true)
	end
	Motion.play(character, "UltCharge")
	Sound.play("ultOpen")
	Fx.impactFrame(0.07)

	local function finish()
		RunService:UnbindFromRenderStep("BrawlCinema")
		clear()
		space(false)
		lampHolder:Destroy()
		if mine then
			if root.Parent then
				root.CFrame = CFrame.lookAt(base, base + AHEAD)
				root.Anchored = false
				root.AssemblyLinearVelocity = Vector3.zero
				local look = Vector3.new(oldLook.X, math.clamp(oldLook.Y, -0.8, -0.2), oldLook.Z).Unit
				camera.CFrame = CFrame.lookAt(base - look * math.clamp(oldZoom, 12, 34), base)
			end
			camera.CameraType = Enum.CameraType.Custom
			Hud.cinema(false)
		end
		Cinema.playing, Cinema.mine = false, false
		Fx.overlay.Enabled = true
		if onDone then
			onDone()
		end
	end

	RunService:BindToRenderStep("BrawlCinema", Enum.RenderPriority.Camera.Value, function(dt)
		local t = os.clock() - start
		if t >= FINISH or not root.Parent then
			finish()
			return
		end

		---------------- 사건
		once("sky", t, 0.12, function()
			space(true)
			for i, data in { { -260, 190, -520, VIOLET, 620 }, { 240, 260, -560, rgb(255, 90, 150), 520 }, { 60, 380, -420, rgb(60, 130, 255), 700 }, { -420, 200, 160, rgb(90, 60, 220), 640 }, { 380, 180, 260, rgb(220, 70, 160), 560 } } do
				local holder = glow(Vector3.new(data[1], data[2], data[3]), data[5], data[4], 0.55 + (i % 2) * 0.1, 1.2)
				table.insert(nebula, holder)
			end
			-- 사방을 둘러싼 별
			local dome = Fx.part({ Transparency = 1, Size = Vector3.one * 760, Position = base + UP * 60 })
			for _, data in { { 420, 2.6, rgb(255, 255, 255) }, { 160, 5, rgb(190, 214, 255) }, { 90, 7, rgb(255, 214, 170) } } do
				local stars = Instance.new("ParticleEmitter")
				stars.Texture, stars.Color, stars.LightEmission, stars.LightInfluence, stars.Brightness = "rbxasset://textures/particles/sparkles_main.dds", ColorSequence.new(data[3]), 1, 0, 3
				stars.Shape, stars.ShapeStyle, stars.ShapeInOut = Enum.ParticleEmitterShape.Sphere, Enum.ParticleEmitterShapeStyle.Surface, Enum.ParticleEmitterShapeInOut.Inward
				stars.Speed, stars.Lifetime, stars.Enabled = NumberRange.new(0.01), NumberRange.new(9), false
				stars.Size = Fx.curve({ 0, data[2] }, { 0.2, data[2] * 1.5 }, { 0.35, data[2] * 0.8 }, { 0.5, data[2] * 1.5 }, { 1, data[2] })
				stars.Parent = dome
				stars:Emit(data[1])
			end
			table.insert(nebula, dome)
			Fx.shake(0.6)
		end)
		once("aura", t, 0.2, function()
			Fx.aura(character, 1.3, VIOLET)
			Fx.crack(floor, 16, VIOLET, 1.6)
			Fx.floatDebris(base, 18, 34, 1.7, 18)
			Fx.tween(lamp, 0.6, { Brightness = 3.2 })
			Fx.tween(rim, 0.6, { OutlineTransparency = 0.25 })
			Sound.play("ultCharge")
		end)
		for i = 0, 3 do
			once("pulse" .. i, t, 0.35 + i * 0.3, function()
				Fx.ring(floor, 10 + i * 5, if i % 2 == 0 then VIOLET else GOLD, 0.5)
				Fx.shake(0.35 + i * 0.1)
			end)
		end
		once("rise", t, RISE, function()
			Motion.play(character, "UltRise")
			Fx.boom(base, 20, VIOLET)
			Fx.crack(floor, 22, rgb(220, 190, 255), 1.4)
			Fx.shake(0.95)
			Fx.trailOf(character, 0.8, VIOLET, 0.045, 0.45)
			-- 함께 솟구치는 빛줄기
			for i = 1, 46 do
				task.delay(math.random() * 0.5, function()
					local angle, reach = math.random() * 6.3, 5 + math.random() * 26
					local spot = base + Vector3.new(math.cos(angle) * reach, 0, math.sin(angle) * reach)
					local tall = 8 + math.random() * 20
					local ray = Fx.neon(Vector3.new(0.22, tall, 0.22), CFrame.new(spot), if i % 3 == 0 then GOLD elseif i % 3 == 1 then ICE else VIOLET, 0.15)
					Fx.tween(ray, 0.6, { CFrame = CFrame.new(spot + UP * 80), Transparency = 0.8 }, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
					Debris:AddItem(ray, 0.62)
				end)
			end
			if mine then
				Fx.speedLines(0.75, 1.2, rgb(224, 206, 255))
			end
			Sound.play("ultRise")
		end)
		once("hole", t, RISE + 0.7, function()
			hole = blackHole(Vector3.new(base.X * 0.4, 168, base.Z - 165))
			fall = infall(hole)
			Sound.play("ultHole")
		end)
		once("grab", t, GRAB, function()
			Fx.impactFrame(0.08)
			if mine then
				Hud.flash(rgb(230, 214, 255), 0.75, 0.3)
			end
			clear()
			local hand = character:FindFirstChild("RightHand")
			fist = blackHole(hand and hand.Position or base)
			fist.radius = 0.42
			Sound.play("ultGrab")
		end)
		once("dive", t, DIVE, function()
			Motion.play(character, "UltDive")
			Fx.trailOf(character, 0.26, GOLD, 0.03, 0.4)
			if mine then
				Fx.speedLines(0.3, 1.5, rgb(255, 236, 200))
			end
			Sound.play("swingBig")
		end)
		once("hit", t, HIT, function()
			clear()
			Motion.play(character, "UltLand")
			Fx.impactFrame(0.09)
			Hud.flash(Color3.new(1, 1, 1), if mine then 1 else 0.6, 0.55)
			Fx.shake(1.1)
			lamp.Brightness, rim.OutlineTransparency = 0, 1
			bigBang(base, floor)
			Sound.play("ultHit")
			if mine then
				Hud.cinemaHit()
			end
		end)
		for i = 1, 3 do
			once("after" .. i, t, HIT + i * 0.22, function()
				Fx.shake(1.05 - i * 0.12)
				Sound.play("boom", nil, 0.8 - i * 0.15)
			end)
		end
		once("hero", t, HERO, function()
			space(false)
			if mine then
				Hud.flash(rgb(255, 244, 226), 0.95, 0.5)
				Hud.cinemaEnd()
			end
			for i = 1, 4 do
				task.delay(i * 0.12, function()
					Fx.boom(base - AHEAD * (14 + i * 3) + RIGHT * (i * 9 - 22), 10, Fx.HOT)
				end)
			end
			Sound.play("ultEnd")
		end)

		---------------- 몸
		local height = 0
		if t >= RISE and t < DIVE then
			height = 50 * (1 - (1 - span(t, RISE, RISE + 0.75)) ^ 3) + math.sin(t * 2.4) * 0.6 * span(t, RISE + 0.7, RISE + 1.2)
		elseif t >= DIVE and t < HIT then
			height = 50 * (1 - span(t, DIVE, HIT) ^ 2)
		end
		local body = base + UP * height
		if mine then
			root.CFrame = CFrame.lookAt(body, body + AHEAD)
		end
		lampHolder.Position = body + AHEAD * 6 + UP * 3 + RIGHT * 3
		if hole then
			hole.radius = 1 + 33 * ease(span(t, RISE + 0.7, GRAB - 0.25)) * (1 - 0.35 * ease(span(t, GRAB - 0.25, GRAB)))
			hole.update(t)
			fall.update(dt, 0.5 + 2.2 * span(t, RISE + 1.2, GRAB))
			if math.random() < dt * 9 then
				Fx.shake(0.32 + 0.3 * span(t, RISE + 0.7, GRAB))
			end
		end
		if fist then
			local hand = character:FindFirstChild("RightHand")
			fist.center = hand and hand.Position + UP * 0.25 or body
			fist.radius = 0.42 + math.sin(t * 40) * 0.05
			fist.update(t * 2)
		end

		---------------- 카메라
		if mine then
			local cf, fov
			if t < RISE then
				local a = ease(t / RISE)
				local from = base + AHEAD * (8.2 - a * 1.6) + RIGHT * (3.4 - a * 6) + UP * (1.4 - a * 2.6)
				cf, fov = CFrame.lookAt(from, base + UP * (0.6 + a * 0.9)) * CFrame.Angles(0, 0, math.rad(-7 + a * 12)), 62 - a * 15
			elseif t < RISE + 0.72 then
				local a = span(t, RISE, RISE + 0.72)
				cf, fov = CFrame.lookAt(body + UP * (6.5 - a * 1.5) + AHEAD * (4.6 - a) + RIGHT * 2.2, body - UP * 3) * CFrame.Angles(0, 0, math.rad(10 + a * 24)), 92 - a * 10
			elseif t < RISE + 1.75 then
				local a = ease(span(t, RISE + 0.72, RISE + 1.75))
				local from = body - AHEAD * (12 + a * 6) + RIGHT * (5 - a * 3) - UP * (4.5 + a * 1.5)
				cf, fov = CFrame.lookAt(from, (body + UP * 3):Lerp(Vector3.new(base.X * 0.4, 168, base.Z - 165), 0.42 + a * 0.1)), 74
			elseif t < GRAB then
				local a = span(t, RISE + 1.75, GRAB)
				cf, fov = CFrame.lookAt(Vector3.new(74 - a * 12, 17 + a * 5, 14 - a * 8), Vector3.new(-4, 82, -90)) * CFrame.Angles(0, 0, math.rad(-5)), 80
			elseif t < DIVE then
				local a = span(t, GRAB, DIVE)
				local hand = character:FindFirstChild("RightHand")
				local at = hand and hand.Position or body
				cf, fov = CFrame.lookAt(at + AHEAD * (6.5 - a * 2) - RIGHT * (2.5 - a) - UP * 1.6, at - UP * 0.9) * CFrame.Angles(0, 0, math.rad(6)), 52 - a * 8
			elseif t < HIT then
				cf, fov = CFrame.lookAt(base + RIGHT * 30 + AHEAD * 22 + UP * 13, body + UP * 2), 78
			elseif t < HERO then
				local a = 1 - (1 - span(t, HIT, HERO)) ^ 2
				cf, fov = CFrame.lookAt(base + AHEAD * (78 + a * 46) + RIGHT * (26 + a * 14) + UP * (16 + a * 14), base + UP * (18 + a * 12)), 74
			else
				local a = ease(span(t, HERO, FINISH))
				cf, fov = CFrame.lookAt(base + AHEAD * (8.6 - a * 1.4) + RIGHT * (2.6 + a) - UP * (1.7 - a * 0.7), base + UP * (0.2 + a * 0.7)) * CFrame.Angles(0, 0, math.rad(-4)), 54 - a * 6
			end
			camera.CameraType = Enum.CameraType.Scriptable
			camera.CFrame, camera.FieldOfView = cf, fov
		end
	end)
end

return Cinema
