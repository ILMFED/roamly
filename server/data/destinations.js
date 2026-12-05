/**
 * 漫游志 ROAMLY — 内置目的地手册
 * 用于无密钥演示模式，也用于补齐缺失的景点介绍。
 * version: 0.1.2
 */

export const DESTINATION_PROFILES = [
  {
    name: '杭州',
    aliases: ['杭州市', 'hangzhou', '杭州西湖'],
    center: { lat: 30.2515, lng: 120.1499 },
    tagline: '一半山水，一半人间',
    intro:
      '杭州适合把步子放慢。清晨沿西湖看雾，午后钻进龙井的茶山，夜里在运河边听水声。它不急着让你看完，只想让你待久一点。',
    foods: ['片儿川', '龙井虾仁', '葱包桧', '定胜糕', '东坡肉'],
    attractions: [
      {
        name: '西湖',
        lat: 30.2515,
        lng: 120.1499,
        category: '湖泊',
        rating: 4.9,
        duration: '3小时',
        description: '从断桥到苏堤，沿湖慢走最能体会杭州的留白。清晨薄雾或傍晚落日时尤其动人。',
      },
      {
        name: '灵隐寺',
        lat: 30.2408,
        lng: 120.1023,
        category: '古寺',
        rating: 4.8,
        duration: '2.5小时',
        description: '藏在飞来峰与密林之间，香火与山谷的湿气混在一起。建议早到，避开正午人流。',
      },
      {
        name: '西溪国家湿地公园',
        lat: 30.2702,
        lng: 120.0604,
        category: '湿地',
        rating: 4.6,
        duration: '3小时',
        description: '芦苇、水道与旧村落交错的慢行地。坐一程摇橹船，比步行更接近西溪的节奏。',
      },
      {
        name: '龙井村',
        lat: 30.2188,
        lng: 120.1057,
        category: '茶山',
        rating: 4.5,
        duration: '2.5小时',
        description: '沿着茶园小径上坡，找一处农家喝杯当季龙井。春天是茶香最盛的时候。',
      },
      {
        name: '南宋御街',
        lat: 30.2462,
        lng: 120.1697,
        category: '历史街区',
        rating: 4.3,
        duration: '1.5小时',
        description: '从鼓楼走向河坊街，老字号、药铺与市井小吃连成一条适合傍晚闲逛的街。',
      },
      {
        name: '京杭大运河·拱宸桥',
        lat: 30.3197,
        lng: 120.1418,
        category: '运河',
        rating: 4.5,
        duration: '2小时',
        description: '桥下船来船往，桥边是安静的博物馆与旧仓库。夜里亮灯后更有生活气。',
      },
    ],
  },
  {
    name: '成都',
    aliases: ['成都市', 'chengdu', '蓉城'],
    center: { lat: 30.6598, lng: 104.0633 },
    tagline: '把日子过巴适',
    intro:
      '成都的魅力不在打卡表上，而在茶馆、苍蝇馆子和慢半拍的语气里。看一场熊猫，吃一顿火锅，再把下午留给公园，才算是真正到了成都。',
    foods: ['钟水饺', '担担面', '火锅', '甜水面', '蛋烘糕'],
    attractions: [
      {
        name: '成都大熊猫繁育研究基地',
        lat: 30.7325,
        lng: 104.1433,
        category: '动物园',
        rating: 4.8,
        duration: '3小时',
        description: '大熊猫上午最活跃，建议开门就进。月亮产房与幼年园是优先级最高的区域。',
      },
      {
        name: '武侯祠',
        lat: 30.6448,
        lng: 104.0432,
        category: '历史古迹',
        rating: 4.7,
        duration: '2小时',
        description: '三国记忆与川西园林叠在一起，红墙竹影很适合慢慢走。旁边就是锦里。',
      },
      {
        name: '杜甫草堂',
        lat: 30.6602,
        lng: 104.0292,
        category: '园林',
        rating: 4.7,
        duration: '2小时',
        description: '竹木深秀的诗人故居。雨后的草堂尤其安静，适合读几页诗再离开。',
      },
      {
        name: '宽窄巷子',
        lat: 30.6634,
        lng: 104.0557,
        category: '历史街区',
        rating: 4.4,
        duration: '2小时',
        description: '老成都院落改造的街区，商业化但依旧好逛。拐进支巷能找到更安静的小店。',
      },
      {
        name: '人民公园',
        lat: 30.6549,
        lng: 104.0556,
        category: '城市公园',
        rating: 4.6,
        duration: '1.5小时',
        description: '去鹤鸣茶社点一碗盖碗茶，看本地人打牌、掏耳朵。这里比任何景点都像成都。',
      },
      {
        name: '锦里',
        lat: 30.6443,
        lng: 104.0446,
        category: '街区',
        rating: 4.3,
        duration: '1.5小时',
        description: '紧邻武侯祠的川西风情街。傍晚灯笼亮起时最好看，小吃挑人多的摊位买。',
      },
    ],
  },
  {
    name: '西安',
    aliases: ['西安市', 'xian', "xi'an", '长安'],
    center: { lat: 34.261, lng: 108.9423 },
    tagline: '一城看尽千年',
    intro:
      '西安的厚度在脚下。城墙、碑刻、博物馆与夜市彼此相邻，白天读历史，晚上吃肉夹馍。给它三天，你能穿过好几个朝代。',
    foods: ['肉夹馍', '羊肉泡馍', 'biangbiang面', '甑糕', '胡辣汤'],
    attractions: [
      {
        name: '秦始皇帝陵博物院（兵马俑）',
        lat: 34.3841,
        lng: 109.2734,
        category: '世界遗产',
        rating: 4.9,
        duration: '4小时',
        description: '一号坑最震撼，建议先看二号、三号坑再回到一号坑。请讲解会让细节活起来。',
      },
      {
        name: '西安城墙',
        lat: 34.261,
        lng: 108.9423,
        category: '古城墙',
        rating: 4.8,
        duration: '2.5小时',
        description: '在永宁门登城，租一辆自行车骑一段。日落前后光线最好，也能看到城市新旧交界。',
      },
      {
        name: '陕西历史博物馆',
        lat: 34.2292,
        lng: 108.9515,
        category: '博物馆',
        rating: 4.8,
        duration: '3小时',
        description: '馆藏密度极高，唐代金银器与壁画不可错过。热门时段需提前预约。',
      },
      {
        name: '大雁塔',
        lat: 34.2206,
        lng: 108.9596,
        category: '古塔',
        rating: 4.6,
        duration: '2小时',
        description: '玄奘译经之地。北广场傍晚有音乐喷泉，登塔可俯瞰城市中轴。',
      },
      {
        name: '大唐不夜城',
        lat: 34.2198,
        lng: 108.9655,
        category: '夜游街区',
        rating: 4.5,
        duration: '2小时',
        description: '一条灯火通明的唐风步行街，适合夜游。人多时往两侧支路走会舒服很多。',
      },
      {
        name: '钟鼓楼',
        lat: 34.261,
        lng: 108.9424,
        category: '古建筑',
        rating: 4.5,
        duration: '1.5小时',
        description: '西安老城的心脏。傍晚登楼看车流绕行，再去回民街吃一顿夜宵。',
      },
    ],
  },
  {
    name: '大理',
    aliases: ['大理市', 'dali', '大理州'],
    center: { lat: 25.6915, lng: 100.1588 },
    tagline: '苍山洱海之间，风很慢',
    intro:
      '大理适合把行程删掉一半。沿着洱海骑车，在喜洲吃一块喜洲粑粑，找一间能看见苍山的院子发呆。这里最好的景点，往往是路上。',
    foods: ['喜洲粑粑', '乳扇', '酸辣鱼', '凉鸡米线', '雕梅'],
    attractions: [
      {
        name: '大理古城',
        lat: 25.6915,
        lng: 100.1588,
        category: '古城',
        rating: 4.4,
        duration: '2.5小时',
        description: '从人民路慢慢走到洋人街，避开主街的喧闹，钻进小巷找咖啡馆和小院。',
      },
      {
        name: '洱海生态廊道',
        lat: 25.7501,
        lng: 100.1987,
        category: '湖岸',
        rating: 4.8,
        duration: '3小时',
        description: '骑行或步行都舒服的一段湖岸。才村到磻溪村一线视野开阔，日落极美。',
      },
      {
        name: '崇圣寺三塔',
        lat: 25.7026,
        lng: 100.1494,
        category: '古塔',
        rating: 4.6,
        duration: '2小时',
        description: '背靠苍山、面向洱海的大理地标。倒影公园是拍摄三塔最经典的角度。',
      },
      {
        name: '喜洲古镇',
        lat: 25.8562,
        lng: 100.1234,
        category: '古镇',
        rating: 4.7,
        duration: '3小时',
        description: '白族民居保存得很好，稻田与老宅相间。尝一块现烤破酥粑粑，再去看转角楼。',
      },
      {
        name: '苍山',
        lat: 25.6566,
        lng: 100.1,
        category: '山岳',
        rating: 4.6,
        duration: '4小时',
        description: '坐洗马潭索道上山，云杉与高山杜鹃一路相随。山上温差大，带件外套。',
      },
      {
        name: '双廊古镇',
        lat: 25.909,
        lng: 100.1899,
        category: '湖滨古镇',
        rating: 4.3,
        duration: '2.5小时',
        description: '贴着洱海东岸的小镇，适合看日落。挑一家临水露台坐一会儿，比赶路值得。',
      },
    ],
  },
  {
    name: '厦门',
    aliases: ['厦门市', 'xiamen', '鹭岛'],
    center: { lat: 24.4478, lng: 118.066 },
    tagline: '海风、旧洋房和一杯冰茶',
    intro:
      '厦门适合懒散地走。上午上岛，下午沿海骑车，傍晚在沙坡尾看船。城市不大，海风会把行程吹得松一点。',
    foods: ['沙茶面', '海蛎煎', '土笋冻', '花生汤', '烧肉粽'],
    attractions: [
      {
        name: '鼓浪屿',
        lat: 24.4478,
        lng: 118.066,
        category: '海岛',
        rating: 4.7,
        duration: '4小时',
        description: '避开龙头路主街，往笔山路和鸡山路走，老别墅与三角梅更安静。记得提前订船票。',
      },
      {
        name: '南普陀寺',
        lat: 24.4436,
        lng: 118.0937,
        category: '古寺',
        rating: 4.7,
        duration: '1.5小时',
        description: '香火旺却秩序井然。寺后五老峰可以登高看海，素饼也值得带一盒。',
      },
      {
        name: '沙坡尾',
        lat: 24.4427,
        lng: 118.0833,
        category: '渔港街区',
        rating: 4.4,
        duration: '2小时',
        description: '旧渔港改造的街区，有咖啡馆、买手店和小型展览。傍晚坐在避风坞边最舒服。',
      },
      {
        name: '环岛路',
        lat: 24.438,
        lng: 118.128,
        category: '海滨',
        rating: 4.6,
        duration: '2.5小时',
        description: '沿海骑行经典路线，椰林、沙滩与木栈道一路展开。选一段骑就好，不必全程。',
      },
      {
        name: '曾厝垵',
        lat: 24.4362,
        lng: 118.1244,
        category: '文创村',
        rating: 4.1,
        duration: '1.5小时',
        description: '热闹的民宿与小吃聚落。适合晚上觅食，白天人少时更能看到渔村旧痕。',
      },
      {
        name: '厦门园林植物园',
        lat: 24.4518,
        lng: 118.1056,
        category: '植物园',
        rating: 4.6,
        duration: '3小时',
        description: '雨林喷雾、多肉园与山海步道都很好拍。建议从西门进，坐观光车省力。',
      },
    ],
  },
  {
    name: '北京',
    aliases: ['北京市', 'beijing', '帝都'],
    center: { lat: 39.9163, lng: 116.3972 },
    tagline: '在宏大与日常之间散步',
    intro:
      '北京适合按片区走，而不是按景点打卡。把一天留给故宫和景山，另一天钻进胡同与公园。城市很大，但故事就藏在转角。',
    foods: ['北京烤鸭', '炸酱面', '铜锅涮肉', '豆汁焦圈', '糖火烧'],
    attractions: [
      {
        name: '故宫博物院',
        lat: 39.9163,
        lng: 116.3972,
        category: '世界遗产',
        rating: 4.9,
        duration: '4小时',
        description: '沿中轴线看三大殿，再拐进东西六宫。建议提前预约，开门即入，先看珍宝馆。',
      },
      {
        name: '景山公园',
        lat: 39.9234,
        lng: 116.3967,
        category: '公园',
        rating: 4.7,
        duration: '1.5小时',
        description: '万春亭是俯瞰故宫屋海中轴线的绝佳位置。从故宫神武门出来过街即到。',
      },
      {
        name: '天坛公园',
        lat: 39.8822,
        lng: 116.4066,
        category: '世界遗产',
        rating: 4.8,
        duration: '2.5小时',
        description: '祈年殿的蓝瓦与古柏相映。清晨能看到本地人晨练，是另一面的天坛。',
      },
      {
        name: '颐和园',
        lat: 39.9999,
        lng: 116.2755,
        category: '皇家园林',
        rating: 4.8,
        duration: '4小时',
        description: '从东宫门进，沿长廊到佛香阁，最后坐船去南湖岛。留足半天慢慢走。',
      },
      {
        name: '南锣鼓巷',
        lat: 39.9337,
        lng: 116.4031,
        category: '胡同街区',
        rating: 4.2,
        duration: '2小时',
        description: '主街偏商业，更好的方式是拐进雨儿胡同、帽儿胡同，看真正的老城生活。',
      },
      {
        name: '中国国家博物馆',
        lat: 39.9056,
        lng: 116.4013,
        category: '博物馆',
        rating: 4.8,
        duration: '3小时',
        description: '国宝密度极高，古代中国基本陈列值得细看。需提前预约，周一通常闭馆。',
      },
    ],
  },
  {
    name: '上海',
    aliases: ['上海市', 'shanghai', '魔都'],
    center: { lat: 31.2303, lng: 121.4752 },
    tagline: '沿着梧桐区，走进城市的褶皱',
    intro:
      '上海不只有天际线。弄堂、梧桐、旧美术馆与街角面包房，拼出更耐看的城市表情。白天走街区，夜里看江，刚刚好。',
    foods: ['生煎', '小笼包', '葱油拌面', '排骨年糕', '本帮红烧肉'],
    attractions: [
      {
        name: '外滩',
        lat: 31.24,
        lng: 121.49,
        category: '滨江',
        rating: 4.8,
        duration: '2小时',
        description: '从外白渡桥走到十六铺，看万国建筑与陆家嘴对望。清晨比夜晚安静许多。',
      },
      {
        name: '豫园',
        lat: 31.227,
        lng: 121.492,
        category: '古典园林',
        rating: 4.5,
        duration: '2小时',
        description: '明代园林与城隍庙商圈相连。建议一早进园，避开午后的旅行团。',
      },
      {
        name: '上海博物馆',
        lat: 31.2303,
        lng: 121.4752,
        category: '博物馆',
        rating: 4.8,
        duration: '3小时',
        description: '青铜、陶瓷与书画馆藏一流。人民广场馆闭馆修缮时，可关注上博东馆。',
      },
      {
        name: '武康路',
        lat: 31.2062,
        lng: 121.438,
        category: '历史街区',
        rating: 4.6,
        duration: '2.5小时',
        description: '梧桐树下的老洋房、咖啡馆与小店。从武康大楼出发，慢慢走到安福路。',
      },
      {
        name: '田子坊',
        lat: 31.21,
        lng: 121.468,
        category: '弄堂街区',
        rating: 4.1,
        duration: '1.5小时',
        description: '石库门里弄改造的创意街区，适合淘小物和喝一杯。人多时钻进支弄更自在。',
      },
      {
        name: '西岸美术馆',
        lat: 31.181,
        lng: 121.463,
        category: '美术馆',
        rating: 4.7,
        duration: '2.5小时',
        description: '沿黄浦江西岸的当代艺术群落，建筑与江景都很舒服。可与滨江步道一起安排。',
      },
    ],
  },
  {
    name: '苏州',
    aliases: ['苏州市', 'suzhou', '姑苏'],
    center: { lat: 31.3246, lng: 120.6296 },
    tagline: '园林一窗，江南一梦',
    intro:
      '苏州的妙处要靠近看。一扇漏窗、一段廊桥、一碗头汤面，都是这座城的语法。别贪多，选两座园子，留一个下午给平江路。',
    foods: ['苏式汤面', '松鼠桂鱼', '生煎', '酒酿圆子', '蟹壳黄'],
    attractions: [
      {
        name: '拙政园',
        lat: 31.3246,
        lng: 120.6296,
        category: '古典园林',
        rating: 4.8,
        duration: '2.5小时',
        description: '苏州园林的代表作，水景与借景层次极佳。开门即入，才能拥有片刻清净。',
      },
      {
        name: '苏州博物馆',
        lat: 31.3236,
        lng: 120.6247,
        category: '博物馆',
        rating: 4.8,
        duration: '2小时',
        description: '贝聿铭设计的现代园林，光影与片石假山值得细看。与拙政园步行可达。',
      },
      {
        name: '平江路',
        lat: 31.3175,
        lng: 120.631,
        category: '历史街区',
        rating: 4.5,
        duration: '2小时',
        description: '沿河的青石板路，评弹声从小茶馆里飘出来。傍晚坐船看两岸灯火。',
      },
      {
        name: '虎丘',
        lat: 31.3392,
        lng: 120.5764,
        category: '古迹',
        rating: 4.5,
        duration: '2.5小时',
        description: '“到苏州不游虎丘乃憾事也”。斜塔、剑池与古树都值得停留。',
      },
      {
        name: '山塘街',
        lat: 31.3234,
        lng: 120.5936,
        category: '水乡街区',
        rating: 4.3,
        duration: '1.5小时',
        description: '七里山塘的夜景最出名。往西段走游客更少，能看到旧时水乡的日常。',
      },
      {
        name: '留园',
        lat: 31.322,
        lng: 120.599,
        category: '古典园林',
        rating: 4.7,
        duration: '2小时',
        description: '以建筑空间与冠云峰闻名，比拙政园更精巧。适合人少时慢慢品。',
      },
    ],
  },
];

function normalizeDestinationName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^中国/, '')
    .replace(/(特别行政区|自治区|地区|市|县)$/u, '');
}

export function findDestinationProfile(city) {
  const normalized = normalizeDestinationName(city);
  if (!normalized) return null;

  let best = null;
  let bestLength = 0;

  for (const profile of DESTINATION_PROFILES) {
    const names = [profile.name, ...profile.aliases].map(normalizeDestinationName);
    for (const name of names) {
      if (!name) continue;
      const matches =
        normalized === name ||
        (name.length >= 2 && normalized.includes(name)) ||
        (normalized.length >= 2 && name.includes(normalized));
      if (matches && name.length > bestLength) {
        best = profile;
        bestLength = name.length;
      }
    }
  }

  return best;
}

export function createGenericProfile(city) {
  return {
    name: city,
    aliases: [],
    center: null,
    tagline: '去一座城，慢慢走',
    intro: `${city}的故事，往往不在清单上。留一点空白给街巷、市场与临时起意的小店，旅程会更像你自己。`,
    foods: ['本地招牌菜', '老街小吃', '城市咖啡馆'],
    attractions: [],
  };
}
