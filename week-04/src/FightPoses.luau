-- 격투 동작. 애니메이션을 업로드하지 않고 관절 각도를 시간 순서대로 적어 둔 것.
-- r(앞뒤, 좌우 비틀기, 옆으로 벌리기) 단위는 도(degree).
--   어깨/엉덩이 앞뒤 + : 앞으로 들기     팔꿈치 + : 굽히기     무릎 - : 굽히기
--   허리 앞뒤 + : 뒤로 젖히기            허리 비틀기 + : 왼쪽으로 돌리기
local function r(x, y, z)
	return CFrame.Angles(math.rad(x), math.rad(y or 0), math.rad(z or 0))
end

-- 기본 방어 자세에 바꿀 관절만 덮어쓴다
local function guard(changes)
	local pose = {
		RightShoulder = r(50, 0, 10),
		LeftShoulder = r(50, 0, -10),
		RightElbow = r(100),
		LeftElbow = r(100),
	}
	for joint, value in changes or {} do
		pose[joint] = value
	end
	return pose
end

local function move(duration, frames)
	return { duration = duration, frames = frames }
end

local jab = guard({ LeftShoulder = r(92), LeftElbow = r(0), Waist = r(-6, -28) })
local cross = guard({ RightShoulder = r(95), RightElbow = r(0), Waist = r(-10, 38) })
local kick = guard({ RightHip = r(105), RightKnee = r(-5), Waist = r(20, -15) })
local chamber = guard({ RightHip = r(60), RightKnee = r(-100), Waist = r(8) })
local dash = guard({
	RightShoulder = r(105), RightElbow = r(0), Waist = r(-25, 35),
	LeftHip = r(40), LeftKnee = r(-35), RightHip = r(-35),
})
local crouch = guard({
	Root = CFrame.new(0, -0.7, 0), Waist = r(-25, -25),
	RightShoulder = r(-25), RightElbow = r(70),
	LeftHip = r(45), RightHip = r(45), LeftKnee = r(-80), RightKnee = r(-80),
})
local uppercut = guard({ RightShoulder = r(165), RightElbow = r(20), Waist = r(15, 30) })
local raise = guard({
	RightShoulder = r(170, 0, 12), LeftShoulder = r(170, 0, -12),
	RightElbow = r(25), LeftElbow = r(25), Waist = r(22),
})
local slam = guard({
	Root = CFrame.new(0, -1.1, 0), Waist = r(-55),
	RightShoulder = r(90), LeftShoulder = r(90), RightElbow = r(0), LeftElbow = r(0),
	LeftHip = r(65), RightHip = r(65), LeftKnee = r(-95), RightKnee = r(-95),
})
local hurt = {
	Waist = r(25), Neck = r(22),
	RightShoulder = r(-20, 0, 35), LeftShoulder = r(-20, 0, -35),
}

return {
	Jab = move(0.34, { { 0, guard() }, { 0.12, jab }, { 0.2, jab }, { 0.34, guard() } }),
	Cross = move(0.34, { { 0, guard() }, { 0.12, cross }, { 0.2, cross }, { 0.34, guard() } }),
	Hook = move(0.40, {
		{ 0, guard() },
		{ 0.07, guard({ LeftShoulder = r(0, 80) * r(90), LeftElbow = r(40), Waist = r(0, 30) }) },
		{ 0.15, guard({ LeftShoulder = r(0, -40) * r(90), LeftElbow = r(40), Waist = r(-8, -40) }) },
		{ 0.26, guard({ LeftShoulder = r(0, -40) * r(90), LeftElbow = r(40), Waist = r(-8, -40) }) },
		{ 0.40, guard() },
	}),
	Kick = move(0.70, { { 0, guard() }, { 0.1, chamber }, { 0.2, kick }, { 0.38, kick }, { 0.52, chamber }, { 0.70, guard() } }),
	Dash = move(0.65, {
		{ 0, guard() },
		{ 0.08, guard({ RightShoulder = r(-40), Waist = r(-10, -35) }) },
		{ 0.16, dash },
		{ 0.45, dash },
		{ 0.65, guard() },
	}),
	Upper = move(0.60, { { 0, guard() }, { 0.13, crouch }, { 0.23, uppercut }, { 0.42, uppercut }, { 0.60, guard() } }),
	Slam = move(1.0, { { 0, guard() }, { 0.3, raise }, { 0.42, raise }, { 0.5, slam }, { 0.75, slam }, { 1.0, guard() } }),
	Hit = move(0.35, { { 0, {} }, { 0.08, hurt }, { 0.2, hurt }, { 0.35, {} } }),
}
