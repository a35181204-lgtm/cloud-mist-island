import { QuestDef } from '../types/game';

export const QUESTS: Record<string, QuestDef> = {
  q_quit_job_test: {
    id: 'q_quit_job_test',
    title: '離職後的第一桶金',
    giverNpcId: 'npc_engineer',
    summary: '前往【逢甲夜市】擊敗 5 隻珍奶精靈，幫阿哲驗證打怪真的比寫週報好賺！',
    introDialogue:
      '嗨！你也是剛遞離職信的新手冒險家嗎？我以前在科學園區每天加班到十點…聽說去右邊的「逢甲夜市」打倒 5 隻【珍奶精靈】就能賺回一天的餐費，你可以先幫我實測看看嗎？',
    progressDialogue:
      '逢甲夜市就在台中公園最右邊的星光傳送門喔！記得打完 5 隻【珍奶精靈】回來告訴我好不好賺！',
    completeDialogue:
      '哇塞！！才打幾隻就掉這麼多金幣跟珍珠！？太好了，我明天就把筆電封箱正式轉職成全職冒險家！這頂湖心亭草帽跟紅茶送你當謝禮！',
    objective: {
      type: 'kill',
      targetId: 'boba_spirit',
      targetName: '珍奶精靈',
      required: 5,
    },
    rewardExp: 110,
    rewardGold: 150,
    rewardItems: [
      { itemId: 'hat_straw', qty: 1 },
      { itemId: 'black_tea', qty: 3 },
    ],
  },
  q_grandma_tea_spores: {
    id: 'q_grandma_tea_spores',
    title: '湖心亭的奇幻新茶方',
    giverNpcId: 'npc_tea_grandma',
    summary: '收集 3 個【紫色迷霧孢子】（逢甲夜市或歌劇院的迷霧毒菇掉落），交給茶攤金珠姨。',
    introDialogue:
      '少年仔，來喝杯古早味紅茶再出發啦！最近雲霧飄進盆地，阿嬤想研究一種喝了會發光的特調烏龍茶。如果路上打【迷霧毒菇】有撿到 3 個「紫色迷霧孢子」，幫阿嬤帶回來好不好？',
    progressDialogue:
      '迷霧毒菇在「逢甲夜市」跟「台中國家歌劇院」都有出沒喔！台中出生的孩子天生有「毒抗性」，特別扛得住它們呢～',
    completeDialogue:
      '哎呀真乖！這孢子拿來曬乾泡茶香得不得了（放心啦阿嬤會先去毒～）。這幾杯珍珠鮮奶茶跟凍頂老烏龍給你帶著，在外面冒險不要餓著了！',
    objective: {
      type: 'collect',
      targetId: 'toxic_spore',
      targetName: '紫色迷霧孢子',
      required: 3,
    },
    rewardExp: 180,
    rewardGold: 220,
    rewardItems: [
      { itemId: 'milk_tea', qty: 2 },
      { itemId: 'dongding_oolong', qty: 2 },
    ],
  },
  q_opera_harmony: {
    id: 'q_opera_harmony',
    title: '白雲曲牆的失落音符',
    giverNpcId: 'npc_guild_guide',
    summary: '前往【台中國家歌劇院】擊敗 4 隻【歌劇幻音靈】，讓飄散的旋律重回和諧。',
    introDialogue:
      '歡迎來到《雲霧島之歌》的台中分部！台中國家歌劇院的白色曲牆最近聚集了太多調皮的【歌劇幻音靈】，整座空中花園都在自動飆高音。能麻煩你去幫忙安撫 4 隻嗎？',
    progressDialogue:
      '從逢甲夜市往右走就能抵達【台中國家歌劇院】囉！那裡的音樂非常夢幻，小心別聽得太入迷被音符撞到。',
    completeDialogue:
      '曲牆的迴聲終於恢復溫柔了！這件「雲霧旅人披風」是公會給傑出冒險家的見面禮——穿上它，接著你就能去挑戰傳說中的【金錢豹】大飯店了！',
    objective: {
      type: 'kill',
      targetId: 'opera_note',
      targetName: '歌劇幻音靈',
      required: 4,
    },
    rewardExp: 280,
    rewardGold: 360,
    rewardItems: [
      { itemId: 'cape_cloud', qty: 1 },
      { itemId: 'milk_tea', qty: 2 },
    ],
  },
  q_golden_leopard_legend: {
    id: 'q_golden_leopard_legend',
    title: '金錢豹的傳說大總管',
    giverNpcId: 'npc_guild_guide',
    summary: '深入【金錢豹】擊敗小頭目【金豹大總管】，成為台中盆地最閃亮的新手英雄！',
    introDialogue:
      '最後一項重磅委託！在歌劇院更深處，有一座金光閃閃的童話宮殿——【金錢豹】。裡面的【陣頭小虎仔】跟傳奇小頭目【金豹大總管】正開著永不結束的撒幣派對！準備好紅茶跟烏龍茶，去會會大總管吧！',
    progressDialogue:
      '【金錢豹】在台中國家歌劇院最右邊的傳送點！大總管實力很強，建議先升到 Lv.5 以上並裝備好頭飾再挑戰喔！',
    completeDialogue:
      '太不可思議了！！你竟然真的擊敗了金豹大總管，還全身而退！這下整座台中盆地都知道你的大名了——誰還想回去當社畜啊，冒險萬歲！',
    objective: {
      type: 'kill',
      targetId: 'golden_leopard_boss',
      targetName: '金豹大總管',
      required: 1,
    },
    rewardExp: 550,
    rewardGold: 888,
    rewardItems: [
      { itemId: 'cape_golden_leopard', qty: 1 },
      { itemId: 'milk_tea', qty: 3 },
      { itemId: 'dongding_oolong', qty: 3 },
    ],
  },
};

export const QUEST_ORDER = [
  'q_quit_job_test',
  'q_grandma_tea_spores',
  'q_opera_harmony',
  'q_golden_leopard_legend',
];
