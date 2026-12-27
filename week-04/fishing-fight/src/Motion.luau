-- 동작 재생기(클라이언트). 기본 걷기·달리기 위에 싸움 동작을 얹는다.
local RunService = game:GetService("RunService")
local Rig = require(script.Parent.Rig)
local Clips = require(script.Parent.Clips)

local Motion = { timeScale = 1 }
local fighters = {}
local FLAT = Vector3.new(1, 0, 1)
local UPPER = { Waist = true, Neck = true, RightShoulder = true, RightElbow = true, RightWrist = true, LeftShoulder = true, LeftElbow = true, LeftWrist = true }
local TRACKS = { idle = "507766388", run = "913376220", fall = "507767968" }

local LIMBS = {
	RightHand = { Vector3.new(0, -0.35, 0), Vector3.new(0, 0.75, 0) }, LeftHand = { Vector3.new(0, -0.35, 0), Vector3.new(0, 0.75, 0) },
	RightFoot = { Vector3.new(0, -0.2, -0.35), Vector3.new(0, 1.2, 0.1) }, LeftFoot = { Vector3.new(0, -0.2, -0.35), Vector3.new(0, 1.2, 0.1) },
}

local function addTrails(character, color)
	local trails = {}
	for limb, ends in LIMBS do
		local part = character:FindFirstChild(limb)
		if part then
			local size = part.Size.X
			local a, b = Instance.new("Attachment"), Instance.new("Attachment")
			a.Position, b.Position = ends[1] * size, ends[2] * size
			a.Parent, b.Parent = part, part
			local trail = Instance.new("Trail")
			trail.Attachment0, trail.Attachment1 = a, b
			trail.Enabled = false
			trail.Lifetime = 0.16
			trail.MinLength = 0.02
			trail.LightEmission = 0.75
			trail.LightInfluence = 0
			trail.FaceCamera = false
			trail.Color = ColorSequence.new(Color3.new(1, 1, 1), color)
			trail.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.25), NumberSequenceKeypoint.new(0.4, 0.55), NumberSequenceKeypoint.new(1, 1) })
			trail.WidthScale = NumberSequence.new(1, 0.35)
			trail.Parent = part
			trails[limb] = trail
		end
	end
	return trails
end

function Motion.add(character, options)
	local f = fighters[character]
	if f then
		return f
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	local root = character:FindFirstChild("HumanoidRootPart")
	local geometry, joints = Rig.bind(character)
	if not geometry or not humanoid or not root then
		return nil
	end
	options = options or {}
	f = {
		character = character, humanoid = humanoid, root = root, g = geometry, joints = joints,
		clip = nil, t = 0, speed = 1, fade = 1, fadeTime = 0.1, frozen = 0, jolt = 0, stance = 1, upper = 1, combat = true, clock = math.random() * 6,
		from = {}, shown = {}, act = {}, idle = {}, pose = {}, seenY = 0,
	}
	f.trails = addTrails(character, options.color or Color3.fromRGB(255, 196, 110))
	if options.rival then
		local animator = humanoid:FindFirstChildOfClass("Animator")
		if animator then
			f.tracks = {}
			for name, id in TRACKS do
				local animation = Instance.new("Animation")
				animation.AnimationId = "rbxassetid://" .. id
				local track = animator:LoadAnimation(animation)
				track.Priority = Enum.AnimationPriority.Core
				track.Looped = true
				track:Play(0, if name == "idle" then 1 else 0.001)
				f.tracks[name] = track
			end
		end
	end
	fighters[character] = f
	return f
end

-- 아바타가 늦게 입혀지면 치수가 바뀌므로 다시 잰다
function Motion.refit(character)
	local f = fighters[character]
	if f then
		local geometry, joints = Rig.bind(character)
		if geometry then
			f.g, f.joints = geometry, joints
		end
	end
end

function Motion.remove(character)
	local f = fighters[character]
	if f then
		for _, trail in f.trails do
			trail.Enabled = false
		end
		fighters[character] = nil
	end
end

local function change(f, clip, blend)
	for name, value in f.shown do
		f.from[name] = value
	end
	f.fade = if next(f.shown) then 0 else 1
	f.fadeTime = blend
	f.clip = clip
	f.t = 0
	for _, trail in f.trails do
		trail.Enabled = false
	end
end

function Motion.play(character, name, options)
	local f = fighters[character]
	local clip = Clips.get(name, options and options.wind)
	if not f or not clip then
		return
	end
	change(f, clip, clip.blend or 0.07)
	f.name = name
	f.speed = options and options.speed or 1
end

function Motion.stop(character, name)
	local f = fighters[character]
	if f and f.clip and (not name or f.name == name) then
		change(f, nil, 0.16)
		f.name = nil
	end
end

function Motion.current(character)
	local f = fighters[character]
	return f and f.name
end

-- 맞는 순간의 멈춤
function Motion.freeze(character, seconds, jolt)
	local f = fighters[character]
	if f then
		f.frozen = os.clock() + seconds
		f.jolt = jolt or 0
	end
end

function Motion.setCombat(character, on)
	local f = fighters[character]
	if f then
		f.combat = on
	end
end

local function idlePose(f)
	local pose = f.pose
	for key, value in Clips.Poses.Guard do
		pose[key] = value
	end
	local beat = math.sin(f.clock * 5.2)
	local slow = math.sin(f.clock * 2.6 + 0.6)
	pose.pp += Vector3.new(slow * 0.06, beat * 0.055, 0)
	pose.cr += Vector3.new(beat * 1.6, slow * 3, 0)
	pose.rh += Vector3.new(slow * 0.03, -beat * 0.06, slow * 0.05)
	pose.lh += Vector3.new(-slow * 0.04, beat * 0.07, -slow * 0.09)
	return pose
end

RunService.PreSimulation:Connect(function(dt)
	local now = os.clock()
	local camera = workspace.CurrentCamera.CFrame.Position
	for character, f in fighters do
		if not character.Parent or not f.root.Parent then
			fighters[character] = nil
			continue
		end
		local step = dt * Motion.timeScale
		if now < f.frozen then
			step *= 0.04
		end
		f.clock += step
		local velocity = f.root.AssemblyLinearVelocity
		local speed = (velocity * FLAT).Magnitude
		local grounded = f.humanoid.FloorMaterial ~= Enum.Material.Air

		if f.tracks then
			local scale = character:GetScale()
			local moving = math.clamp((speed - 1) / 5, 0, 1)
			f.tracks.run:AdjustWeight(math.max(moving, 0.001), 0.12)
			f.tracks.run:AdjustSpeed(speed / (15 * scale) * Motion.timeScale)
			f.tracks.fall:AdjustWeight(if grounded then 0.001 else 1, 0.1)
		end
		if (f.root.Position - camera).Magnitude > 260 then
			continue
		end

		local wantStance = if f.combat and grounded and speed < 3 then 1 else 0
		f.stance += (wantStance - f.stance) * math.min(1, dt * 11)
		-- 걸을 때는 다리만 걷고 두 팔은 계속 가드를 올린다. 전력으로 달리면 팔도 흔든다
		local wantUpper = if not (f.combat and grounded) then 0 elseif speed < 3 then 1 else math.clamp(1.25 - speed / 22, 0.3, 0.88)
		f.upper += (wantUpper - f.upper) * math.min(1, dt * 9)
		local clip = f.clip
		if clip then
			f.t += step * f.speed
			if f.t >= clip.d then
				if clip.loop then
					f.t -= clip.d
				elseif clip.hold then
					f.t = clip.d
				else
					change(f, nil, 0.18)
					f.name = nil
					clip = nil
				end
			end
		end
		if f.fade < 1 then
			f.fade = math.min(1, f.fade + step * (if clip then f.speed else 1) / f.fadeTime)
		end

		local source, joints = f.idle, f.joints
		if clip then
			local pose = Clips.sample(clip, f.t, f.pose)
			if clip.tremble and f.t < clip.tremble then
				-- 큰 공격을 모으는 동안 부르르 떤다
				local power = f.t / clip.tremble * 0.05
				pose.pp += Vector3.new(math.sin(now * 70) * power, 0, math.cos(now * 63) * power)
			end
			source = Rig.solve(f.g, pose, f.act)
			if clip.trail then
				for _, window in clip.trail do
					local trail = f.trails[window[1]]
					if trail then
						trail.Enabled = f.t >= window[2] and f.t <= window[3]
					end
				end
			end
		elseif f.stance > 0.01 or f.upper > 0.01 then
			Rig.solve(f.g, idlePose(f), f.idle)
		end

		local ease = f.fade * f.fade * (3 - 2 * f.fade)
		for _, name in Rig.JOINTS do
			local joint = joints[name]
			local value
			if clip then
				value = source[name]
			else
				value = joint.Transform
				local weight = if UPPER[name] then math.max(f.stance, f.upper) else f.stance
				if weight > 0.01 and f.idle[name] then
					value = value:Lerp(f.idle[name], weight)
				end
			end
			if f.fade < 1 and f.from[name] then
				value = f.from[name]:Lerp(value, ease)
			end
			f.shown[name] = value
			if name == "Root" and now < f.frozen and f.jolt > 0 then
				value = CFrame.new(math.sin(now * 90) * f.jolt, 0, math.cos(now * 77) * f.jolt) * value
			end
			joint.Transform = value
		end
	end
end)

return Motion
