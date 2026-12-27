-- 서버와 클라이언트가 같이 쓰는 설정. 숫자를 바꾸면 게임 밸런스가 바뀐다.
local Debris = game:GetService("Debris")

local Shared = {}

Shared.MAX_HEALTH = 100
Shared.WALK_SPEED = 18
Shared.DUMMY_COUNT = 2 -- 혼자 연습할 때 때려 볼 인형 수 (0 이면 없음)
Shared.STUN_TIME = 0.45 -- 맞으면 이만큼 공격을 못 한다
Shared.COMBO_RESET = 1.0 -- 이 시간 넘게 안 때리면 1타부터 다시

-- 마우스 클릭 연속 공격 (1타 → 4타)
Shared.Combo = {
	{ pose = "Jab", damage = 6, hitAt = 0.12, duration = 0.34, range = 6.5, knockback = 8 },
	{ pose = "Cross", damage = 6, hitAt = 0.12, duration = 0.34, range = 6.5, knockback = 8 },
	{ pose = "Hook", damage = 8, hitAt = 0.15, duration = 0.40, range = 6.5, knockback = 10 },
	{ pose = "Kick", damage = 12, hitAt = 0.20, duration = 0.70, range = 7.5, knockback = 45 },
}

-- armor = 쓰는 동안 맞아도 끊기지 않는다
Shared.Skills = {
	Dash = {
		key = "Q", label = "돌진 펀치", pose = "Dash", cooldown = 6,
		damage = 18, hitAt = 0.12, activeTime = 0.3, duration = 0.65, range = 6.5,
		knockback = 50, armor = true, dashSpeed = 80, dashTime = 0.3,
	},
	Upper = {
		key = "E", label = "올려치기", pose = "Upper", cooldown = 8,
		damage = 18, hitAt = 0.22, duration = 0.6, range = 7,
		knockback = 8, launch = 60,
	},
	Slam = {
		key = "R", label = "땅울림", pose = "Slam", cooldown = 14,
		damage = 25, hitAt = 0.5, duration = 1.0, range = 14, around = true,
		knockback = 40, launch = 35, armor = true,
	},
}
Shared.SkillOrder = { "Dash", "Upper", "Slam" }

-- 캐릭터를 잠깐 밀어낸다. 그 캐릭터의 물리를 맡은 쪽에서 불러야 한다.
function Shared.push(root, velocity, duration)
	local humanoid = root.Parent:FindFirstChildOfClass("Humanoid")
	if velocity.Y > 0 and humanoid then
		humanoid:ChangeState(Enum.HumanoidStateType.Freefall)
	end

	local attachment = Instance.new("Attachment")
	attachment.Parent = root

	local mover = Instance.new("LinearVelocity")
	mover.Attachment0 = attachment
	mover.MaxForce = 1000000
	mover.VectorVelocity = velocity
	mover.Parent = attachment

	Debris:AddItem(attachment, duration)
end

return Shared
