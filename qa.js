// [角色 ID, 中文问题, 中文回答, English question, English answer]
const qa = [
['columbina','轨道满了再入轨会怎样？','轨道最多容纳 3 张牌。第 4 张牌进入时，通常会丢弃最左侧的牌。如果持有脆弱树脂，最早入轨的牌会回到手牌，本回合耗能变为 0。','What happens when Orbit is full?','Orbit holds three cards. A fourth normally discards the leftmost card. With Fragile Resin, the oldest card returns to your Hand and costs 0 this turn.'],
['columbina','入轨和在轨分别什么时候触发？','按指定耗能打出牌时触发入轨。你的回合结束时，仍在轨道中且带有「在轨」的牌会再次触发入轨效果，并各提供 1 层潮汐。其他牌仅留在轨道中不会提供潮汐。','When do Enter Orbit and In Orbit trigger?','Pay the specified cost to trigger Enter Orbit. At the end of your turn, each card still in Orbit with the In Orbit keyword repeats its entry effect and grants 1 Tide. Other cards do not grant Tide just for being in Orbit.'],
['layla','睡眠时受到伤害会怎样？','受到伤害后进入清醒。清醒时压力达到 5 点会进入焦虑。失去所有压力后从焦虑回到清醒。','What wakes Layla up?','Taking damage wakes her. At 5 Pressure while awake, she becomes anxious. Losing all Pressure while anxious returns her to the awake state.'],
['layla','飞星会用掉哪颗晚星？','飞星激发最左侧的 1 颗晚星，攻击指定目标，同时触发这颗晚星的被动格挡。','Which Night Star is used first?','Shooting Star evokes the leftmost Night Star, attacks the chosen target and triggers its passive Block.'],
['sandrone','法洁欧满血时，维修还有用吗？','有。维修溢出的回复会转化为等量活力。如果法洁欧尚未出现，维修会直接召唤它。','Is Maintenance useful at full HP?','Yes. Excess healing becomes an equal amount of Vigor. If Fagio is absent, Maintenance summons it.'],
['sandrone','只有 2 点功率时使用冷却 5，能拿多少格挡？','获得 2 点格挡。冷却按实际失去的功率计算，最多消耗效果标注的数值。','How much Block does Cooling 5 grant with 2 Power?','You gain 2 Block. Cooling grants Block equal to the Power actually spent.'],
['varesa','为什么疾驰抽到的牌不能打出？','疾驰会赋予这些牌惯性。惯性让它们本回合无法打出，解除惯性后即可正常使用。','Why can’t I play cards drawn by Riding?','Riding gives the drawn cards Inertia for this turn. Remove Inertia to play them sooner.'],
['varesa','喝彩多少次才有格挡？','每次喝彩都会获得等同于当前奖牌等级的格挡。例如奖牌等级为 3，喝彩两次共获得 6 点格挡，未计其他修正。','How much Block does Ovation grant?','Each Ovation grants Block equal to your medal level. At level 3, two Ovations grant 6 Block before modifiers.'],
['yoimiya','花火牌打出后去了哪里？','花火牌打出后会被消耗，并在弃牌堆里生成一张记录它的纸条。打出纸条后，一张带有虚无的复制品会加入手牌。','Where do Firework cards go?','A Firework exhausts and adds a Slip recording it to the discard pile. Playing the Slip adds an Ethereal copy to your hand.'],
['yoimiya','纸条会保留升级吗？','会。记录会保留原牌的升级与永久变化。','Does a Slip preserve upgrades?','Yes. Recording preserves upgrades and permanent changes.'],
['yoimiya','什么时候触发即兴？','抽到牌时立刻打出，或从手牌外打出，都可以触发即兴。','What triggers Improv?','Play the card immediately when drawn or play it from outside your hand.']
]
