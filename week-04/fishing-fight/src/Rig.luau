--!strict
-- 자세 계산기. 손과 발의 목표 위치로 R15 관절 각도를 구한다(2관절 IK).
-- 좌표는 표준 R15 몸 기준: 원점 = HumanoidRootPart 가운데, 앞 = -Z, 오른쪽 = +X, 발목 높이 = -2.93
local Rig = {}

export type Pose = { [string]: Vector3 }
export type Joint = { a0: CFrame, a1: CFrame }
export type Geometry = { [string]: any }

local SHOULDER_Y, HIP_Y, ARM, LEG = 0.847, -1, 1.713, 1.929
local ORIGIN = Vector3.zero

local function turn(v: Vector3): CFrame
	return CFrame.fromOrientation(math.rad(v.X), math.rad(v.Y), math.rad(v.Z))
end

Rig.JOINTS = {
	"Root", "Waist", "Neck",
	"RightShoulder", "RightElbow", "RightWrist", "LeftShoulder", "LeftElbow", "LeftWrist",
	"RightHip", "RightKnee", "RightAnkle", "LeftHip", "LeftKnee", "LeftAnkle",
}

-- 표준 몸 치수. 미리 보기와 기술 그림에 쓴다
local STANDARD = {
	Root = { Vector3.new(0, -1, 0), Vector3.new(0, -0.2, 0) },
	Waist = { Vector3.new(0, 0.2, 0), Vector3.new(0, -0.849, 0) },
	Neck = { Vector3.new(0, 0.849, 0), Vector3.new(0, -0.576, 0) },
	RightShoulder = { Vector3.new(0.972, 0.598, 0), Vector3.new(-0.501, 0.419, 0) },
	RightElbow = { Vector3.new(0, -0.355, 0), Vector3.new(0, 0.275, 0) },
	RightWrist = { Vector3.new(0, -0.532, 0), Vector3.new(0, 0.132, 0) },
	LeftShoulder = { Vector3.new(-0.972, 0.598, 0), Vector3.new(0.501, 0.419, 0) },
	LeftElbow = { Vector3.new(0, -0.355, 0), Vector3.new(0, 0.275, 0) },
	LeftWrist = { Vector3.new(0, -0.532, 0), Vector3.new(0, 0.132, 0) },
	RightHip = { Vector3.new(0.498, -0.2, 0), Vector3.new(0, 0.471, 0) },
	RightKnee = { Vector3.new(0, -0.449, 0), Vector3.new(0, 0.413, 0) },
	RightAnkle = { Vector3.new(0, -0.596, 0), Vector3.new(0, 0.106, 0) },
	LeftHip = { Vector3.new(-0.498, -0.2, 0), Vector3.new(0, 0.471, 0) },
	LeftKnee = { Vector3.new(0, -0.449, 0), Vector3.new(0, 0.413, 0) },
	LeftAnkle = { Vector3.new(0, -0.596, 0), Vector3.new(0, 0.106, 0) },
}

local function finish(joints: { [string]: Joint }): Geometry
	local g: Geometry = { joints = joints }
	g.pelvis = joints.Root.a0.Position - joints.Root.a1.Position
	local chest = g.pelvis + joints.Waist.a0.Position - joints.Waist.a1.Position
	g.shoulderY = chest.Y + joints.RightShoulder.a0.Position.Y
	g.hipY = g.pelvis.Y + joints.RightHip.a0.Position.Y
	for _, side in { "Right", "Left" } do
		local bone = joints[side .. "Elbow"].a0.Position - joints[side .. "Shoulder"].a1.Position
		local fore = joints[side .. "Wrist"].a0.Position - joints[side .. "Elbow"].a1.Position
		g[side .. "Arm"] = { lateral = bone.X, a = math.max(-bone.Y, 0.05), b = math.max(-fore.Y, 0.05) + joints[side .. "Wrist"].a1.Position.Y }
		local thigh = joints[side .. "Knee"].a0.Position - joints[side .. "Hip"].a1.Position
		local shin = joints[side .. "Ankle"].a0.Position - joints[side .. "Knee"].a1.Position
		g[side .. "Leg"] = { lateral = thigh.X, a = math.max(-thigh.Y, 0.05), b = math.max(-shin.Y, 0.05) }
	end
	g.armScale = (g.RightArm.a + g.RightArm.b) / ARM
	g.legScale = (g.RightLeg.a + g.RightLeg.b) / LEG
	return g
end

function Rig.standard(): Geometry
	local joints = {}
	for name, pair in STANDARD do
		joints[name] = { a0 = CFrame.new(pair[1]), a1 = CFrame.new(pair[2]) }
	end
	return finish(joints)
end

-- 실제 캐릭터의 관절을 찾아 치수를 잰다. R15 가 아니면 nil
function Rig.bind(character: Instance): (Geometry?, { [string]: any }?)
	local found, joints = {}, {}
	for _, item in character:GetDescendants() do
		if item:IsA("AnimationConstraint") and item.Attachment0 and item.Attachment1 then
			found[item.Name] = item
			joints[item.Name] = { a0 = item.Attachment0.CFrame, a1 = item.Attachment1.CFrame }
		elseif item:IsA("Motor6D") and not found[item.Name] then
			found[item.Name] = item
			joints[item.Name] = { a0 = item.C0, a1 = item.C1 }
		end
	end
	for _, name in Rig.JOINTS do
		if not found[name] then
			return nil, nil
		end
	end
	return finish(joints), found
end

local function limb(from: CFrame, size: any, target: Vector3, pole: Vector3, isLeg: boolean): (CFrame, CFrame)
	local a, b = size.a, size.b
	local x = from.RightVector
	local start, upper, direct = from.Position, Vector3.yAxis, ORIGIN
	for _ = 1, if size.lateral == 0 then 1 else 3 do
		start = from.Position + x * size.lateral
		local line = target - start
		local length = math.clamp(line.Magnitude, math.abs(a - b) + 0.02, (a + b) * 0.998)
		direct = if line.Magnitude > 1e-3 then line.Unit else -Vector3.yAxis
		local side = pole - direct * pole:Dot(direct)
		side = if side.Magnitude > 1e-3 then side.Unit else from.LookVector
		local cos = math.clamp((a * a + length * length - b * b) / (2 * a * length), -1, 1)
		upper = direct * cos + side * math.sqrt(1 - cos * cos)
		x = if isLeg then direct:Cross(side) else side:Cross(direct)
		x = x.Unit
		target = start + direct * length
	end
	local lower = (target - (start + upper * a)).Unit
	return CFrame.fromMatrix(ORIGIN, x, -upper, x:Cross(-upper)), CFrame.fromMatrix(ORIGIN, x, -lower, x:Cross(-lower))
end

-- 자세를 관절별 Transform 으로 바꾼다
function Rig.solve(g: Geometry, pose: Pose, out: { [string]: CFrame }): { [string]: CFrame }
	local j = g.joints
	local frame = CFrame.new(g.pelvis + pose.bp * g.legScale) * turn(pose.br) * CFrame.new(-g.pelvis)
	local pelvis = frame * CFrame.new(g.pelvis + pose.pp * g.legScale) * turn(pose.pr)
	out.Root = j.Root.a0:Inverse() * pelvis * j.Root.a1
	local waist = turn(pose.cr)
	out.Waist = waist
	local chest = pelvis * j.Waist.a0 * waist * j.Waist.a1:Inverse()
	out.Neck = (chest * j.Neck.a0).Rotation:Inverse() * frame.Rotation * turn(pose.hr)

	local shoulders = Vector3.new(0, g.shoulderY, 0)
	local hips = Vector3.new(0, g.hipY, 0)
	for _, side in { "Right", "Left" } do
		local key = if side == "Right" then "r" else "l"
		local socket = chest * j[side .. "Shoulder"].a0
		local hand = frame * (shoulders + (pose[key .. "h"] - Vector3.new(0, SHOULDER_Y, 0)) * g.armScale)
		local up, low = limb(socket, g[side .. "Arm"], hand, frame:VectorToWorldSpace(pose[key .. "e"]), false)
		out[side .. "Shoulder"] = socket.Rotation:Inverse() * up * j[side .. "Shoulder"].a1.Rotation
		out[side .. "Elbow"] = up:Inverse() * low
		out[side .. "Wrist"] = turn(pose[key .. "w"])

		local hip = pelvis * j[side .. "Hip"].a0
		local foot = frame * (hips + (pose[key .. "f"] - Vector3.new(0, HIP_Y, 0)) * g.legScale)
		local thigh, shin = limb(hip, g[side .. "Leg"], foot, frame:VectorToWorldSpace(pose[key .. "k"]), true)
		out[side .. "Hip"] = hip.Rotation:Inverse() * thigh * j[side .. "Hip"].a1.Rotation
		out[side .. "Knee"] = thigh:Inverse() * shin
		out[side .. "Ankle"] = shin:Inverse() * frame.Rotation * turn(pose[key .. "a"])
	end
	return out
end

local CHAIN = {
	{ "Root", "HumanoidRootPart", "LowerTorso" }, { "Waist", "LowerTorso", "UpperTorso" }, { "Neck", "UpperTorso", "Head" },
	{ "RightShoulder", "UpperTorso", "RightUpperArm" }, { "RightElbow", "RightUpperArm", "RightLowerArm" }, { "RightWrist", "RightLowerArm", "RightHand" },
	{ "LeftShoulder", "UpperTorso", "LeftUpperArm" }, { "LeftElbow", "LeftUpperArm", "LeftLowerArm" }, { "LeftWrist", "LeftLowerArm", "LeftHand" },
	{ "RightHip", "LowerTorso", "RightUpperLeg" }, { "RightKnee", "RightUpperLeg", "RightLowerLeg" }, { "RightAnkle", "RightLowerLeg", "RightFoot" },
	{ "LeftHip", "LowerTorso", "LeftUpperLeg" }, { "LeftKnee", "LeftUpperLeg", "LeftLowerLeg" }, { "LeftAnkle", "LeftLowerLeg", "LeftFoot" },
}

-- 관절값으로 각 부위의 위치를 구한다(미리 보기용)
function Rig.place(g: Geometry, transforms: { [string]: CFrame }, root: CFrame): { [string]: CFrame }
	local parts = { HumanoidRootPart = root }
	for _, link in CHAIN do
		local joint = g.joints[link[1]]
		parts[link[3]] = parts[link[2]] * joint.a0 * transforms[link[1]] * joint.a1:Inverse()
	end
	return parts
end

return Rig
