const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.equal(scripts.length, 2, "expected the CDN tag and one application script");
for (const [index, source] of scripts.entries()) {
  new vm.Script(source, { filename: "inline-script-" + index + ".js" });
}
const core = scripts[1].split("// ---------- 状态与存储 ----------")[0];
const context = { console };
vm.createContext(context);
vm.runInContext(core + "\nglobalThis.__core = { H, T, TRIGRAM_GUIDE, CI_NOTES, guaciNote, cast, analyze, yaoName, REL, bitsOf, numMoveSum, wordMoveSum, validWordParts, splitWordValues, isWhole, yearBranch, hourNum, mod, lunar, lunarParts, relationText };", context);
const { H, T, TRIGRAM_GUIDE, CI_NOTES, guaciNote, cast, analyze, yaoName, REL, bitsOf, numMoveSum, wordMoveSum, validWordParts, splitWordValues, isWhole, yearBranch, hourNum, mod, lunar, lunarParts, relationText } = context.__core;
assert.equal(Object.keys(CI_NOTES).length, 64, "all 64 hexagrams must have a dedicated guaci note");
for (const h of H) {
  assert.ok(CI_NOTES[h.name], "missing guaci note for " + h.name);
  assert.equal(guaciNote(h), CI_NOTES[h.name], "guaci note lookup for " + h.name);
}
const heng = H.find(h => h.name === "恒");
assert.ok(guaciNote(heng).includes("持久之道") && guaciNote(heng).includes("守正"), "恒卦 note must explain continuity and correctness without reducing it to a lucky/unlucky label");
assert.ok(html.includes("吉凶判断依据") && html.includes("guaciNote(ben)") && html.includes("guaciNote(hu)") && html.includes("guaciNote(bian)"), "judgment evidence must annotate ben, mutual and changed hexagram statements");
assert.ok(html.includes("<h2>周易经文</h2>") && html.includes('<b>注：</b>${esc(guaciNote(ben))}'), "classic text section must visibly separate original text and modern note");
const categoryStart = scripts[1].indexOf("const CATEGORY_SIGNS=");
const categoryEnd = scripts[1].indexOf("\nconst sourceNotice=", categoryStart);
assert.ok(categoryStart >= 0 && categoryEnd > categoryStart, "category interpretation helpers must be extractable");
vm.runInContext(scripts[1].slice(categoryStart, categoryEnd) + "\nglobalThis.__categoryReadings = categoryReadings;", context);
const categoryReadings = context.__categoryReadings;
context.cnchar = { spell: c => ({ "一": "mā", "二": "má", "三": "mǎ", "四": "mà" })[c] };
const toneStart = scripts[1].indexOf("function toneOf");
const toneEnd = scripts[1].indexOf("\nconst strokeOf", toneStart);
assert.ok(toneStart >= 0 && toneEnd > toneStart, "tone conversion helper must be extractable");
vm.runInContext(scripts[1].slice(toneStart, toneEnd) + "\nglobalThis.__toneResults = ['一','二','三','四'].map(toneOf);", context);
assert.deepEqual(Array.from(context.__toneResults), [1, 1, 2, 3], "Mandarin tones map to 平、上、去 groups");
assert.ok(html.includes("多音字请核对读音"), "tone-based word divination must warn about polyphonic readings");
const caseStart = scripts[1].indexOf("const CASES=[");
const caseEnd = scripts[1].indexOf("\nfunction pageCase", caseStart);
assert.ok(caseStart >= 0 && caseEnd > caseStart, "built-in classical case list must be extractable");
vm.runInContext(scripts[1].slice(caseStart, caseEnd) + "\nglobalThis.__cases = CASES;", context);
const cases = context.__cases;
const expectedCases = {
  "观梅占": ["革", "姤", "咸", 2, 3],
  "牡丹占": ["姤", "乾", "鼎", 5, 1],
  "邻夜扣门借物占": ["姤", "乾", "巽", 5, 1],
  "今日动静占": ["升", "归妹", "泰", 8, 5],
  "西林寺牌额占": ["剥", "坤", "艮", 7, 8],
  "老人有忧色占": ["姤", "乾", "巽", 5, 1],
  "少年有喜色占": ["贲", "解", "家人", 3, 7],
  "牛哀鸣占": ["师", "复", "升", 8, 6],
  "鸡悲鸣占": ["小畜", "睽", "乾", 1, 5]
};
assert.equal(cases.length, Object.keys(expectedCases).length, "all registered classical cases must be covered");
const expectedCaseArithmetic = {
  "观梅占": [34, 43, 43, 2, 3, 1],
  "牡丹占": [25, 29, 29, 1, 5, 5],
  "邻夜扣门借物占": [1, 5, 16, 1, 5, 4],
  "今日动静占": [8, 5, 13, 8, 5, 1],
  "西林寺牌额占": [7, 8, 15, 7, 8, 3],
  "老人有忧色占": [1, 5, 10, 1, 5, 4],
  "少年有喜色占": [7, 3, 17, 7, 3, 5],
  "牛哀鸣占": [8, 6, 21, 8, 6, 3],
  "鸡悲鸣占": [5, 1, 10, 5, 1, 4]
};
for (const item of cases) {
  const [upTotal, lowerTotal, movingTotal, up, lower, moving] = expectedCaseArithmetic[item[0]];
  assert.ok(expectedCaseArithmetic[item[0]], "missing arithmetic audit for " + item[0]);
  assert.deepEqual([item[1], item[2], item[3]], [up, lower, moving], item[0] + " raw cast inputs");
  assert.equal(((upTotal - 1) % 8) + 1, up, item[0] + " upper trigram remainder");
  assert.equal(((lowerTotal - 1) % 8) + 1, lower, item[0] + " lower trigram remainder");
  assert.equal(((movingTotal - 1) % 6) + 1, moving, item[0] + " moving-line remainder");
}
assert.equal(cases.find(item => item[0] === "今日动静占")[9], "今日动静如何", "the original six-character text must accompany the built-in case");
assert.equal(cases.find(item => item[0] === "西林寺牌额占")[9], "西林", "the original two-character inscription must accompany the built-in case");
assert.ok(html.includes("word:c[9]||''"), "opening a case must preserve its original text for AI analysis");
const oldManCase = cases.find(item => item[0] === "老人有忧色占");
assert.ok(oldManCase[6].includes("谨慎出入"), "the old-man case must preserve the original warning");
assert.ok(oldManCase[6].includes("巽木为体"), "the old-man case must preserve the correct body/use assignment");
assert.equal(oldManCase[8], "综合", "the spontaneous old-man omen must not be mislabeled as a health question");
assert.ok(oldManCase[6].includes("因鱼骨鲠而终"), "the old-man case must preserve the source's stated fatal outcome");
assert.ok(!oldManCase[6].includes("被鱼骨所伤"), "the old-man case must not soften the source's stated fatal outcome");
const youthCase = cases.find(item => item[0] === "少年有喜色占");
assert.ok(youthCase[6].includes("震木生体、坎水克体"), "the youth case must disclose mixed mutual relations");
assert.ok(!youthCase[7].includes("用生体为喜"), "the youth case must not claim use generates body");
const cowCase = cases.find(item => item[0] === "牛哀鸣占");
assert.ok(cowCase[6].includes("变卦见巽木克体"), "the cow case must distinguish the changed trigram from the mutual trigram");
assert.ok(cowCase[6].includes("原文称“互变俱克”"), "the cow case must preserve the source-text discrepancy");
for (const item of cases) {
  const [benName, huName, bianName, body, use] = expectedCases[item[0]] || [];
  assert.ok(benName, "missing expected result for case " + item[0]);
  const result = analyze(cast(item[1], item[2], item[3], {}));
  assert.equal(result.ben.name, benName, item[0] + " base hexagram");
  assert.equal(result.hu.name, huName, item[0] + " mutual hexagram");
  assert.equal(result.bian.name, bianName, item[0] + " changed hexagram");
  assert.equal(result.ti, body, item[0] + " body trigram");
  assert.equal(result.yong, use, item[0] + " use trigram");
}


assert.equal(H.length, 64, "all 64 hexagrams must be present");
assert.equal(Object.keys(TRIGRAM_GUIDE).length, 8, "all eight trigrams need interpretive guidance");
for (let i = 1; i <= 8; i++) {
  const guide = TRIGRAM_GUIDE[i];
  for (const field of ["nature", "people", "objects", "action", "visual", "scene"]) {
    assert.ok(guide[field], "trigram " + i + " must define " + field);
  }
}
assert.ok(html.includes("图中画了什么"), "the hexagram illustration must explain its visible elements");
assert.ok(html.includes("合起来表达什么"), "the hexagram illustration must explain the combined image");
assert.ok(html.includes("体用与八卦类象"), "body/use analysis must explain trigram symbolism");
assert.ok(html.includes("可能发生什么事：结合卦象作情境推测"), "body/use analysis must infer grounded possible event scenarios");
assert.ok(html.includes("事情可能通过消息、交谈、协商"), "trigram guidance must include concrete scenario examples");
assert.ok(html.includes("const DOMAIN_LABELS={work:'事业',money:'财务',love:'婚恋',home:'家庭'};") && html.includes('<h3>${label}</h3>') && html.includes("domainSection(h,'work')") && html.includes("domainSection(h,'money')") && html.includes("domainSection(h,'love')") && html.includes("domainSection(h,'home')"), "the original four domains must each render as their own card, matching the newer classification sections");
assert.ok(html.includes("const CATEGORY_DOMAIN_GUIDE="), "traditional domains must have trigram-specific detailed guidance");
for (const domainField of ["work", "money", "love", "home"]) {
  for (let trigram = 1; trigram <= 8; trigram++) {
    assert.ok(html.includes(domainField+":"), "domain guide field "+domainField+" must exist");
  }
}
assert.ok(html.includes("上卦 ${T[h.up].n}"), "each domain card must explain upper-trigram imagery");
assert.ok(html.includes("下卦 ${T[h.lo].n}"), "each domain card must explain lower-trigram imagery");
assert.ok(html.includes("本卦综合情境"), "each domain card must provide a combined reading");
assert.ok(html.includes("互卦观察过程中的人事与环境"), "each domain card must explain how to combine base, mutual and changed hexagrams");
assert.ok(!html.includes("<th>常见情境类象</th>"), "the old compact two-column category table must be removed");
assert.ok(html.includes("<h3>天气</h3>"), "classification must include weather readings");
assert.ok(html.includes("<h3>物品特征</h3>"), "classification must include item characteristics");
assert.ok(html.includes("<h3>出行</h3>"), "classification must include travel guidance");
assert.ok(html.includes("<h3>考试</h3>"), "classification must include exam guidance");
assert.ok(html.includes("<h3>失物寻回</h3>"), "classification must include lost-item search guidance");
assert.ok(html.includes("不是气象预报"), "weather symbolism must not be presented as a forecast");
assert.ok(html.includes("不得编造百分比") || html.includes("不是可验证的统计概率"), "lost-item guidance must not invent numerical probabilities");
const categorySample = categoryReadings({ matter: "综合" }, analyze(cast(2, 3, 1, {})));
for (const phrase of ["天气类象", "颜色", "形状", "是否适合", "考试", "寻物位置线索", "寻回倾向"]) {
  assert.ok(categorySample.includes(phrase), "category interpretation must include " + phrase);
}

assert.ok(html.includes("非《周易》经传原文"), "modern category interpretations must be labeled as non-classical text");
assert.ok(html.includes("本卦 · 整体"), "the base hexagram must not be reduced to a simplistic cause label");
assert.ok(html.includes("梅花易数/卷二"), "the app must expose the volume-two source for body/use rules");
assert.ok(html.includes("./docs/source-register.md"), "the app must link to its source register");
assert.equal(new Set(H.map(h => h.up + "," + h.lo)).size, 64, "hexagram trigram pairs must be unique");
const kingWenPairs = "乾11 坤88 屯64 蒙76 需61 讼16 师86 比68 小畜51 履12 泰81 否18 同人13 大有31 谦87 豫48 随24 蛊75 临82 观58 噬嗑34 贲73 剥78 复84 无妄14 大畜71 颐74 大过25 坎66 离33 咸27 恒45 遁17 大壮41 晋38 明夷83 家人53 睽32 蹇67 解46 损72 益54 夬21 姤15 萃28 升85 困26 井65 革23 鼎35 震44 艮77 渐57 归妹42 丰43 旅37 巽55 兑22 涣56 节62 中孚52 小过47 既济63 未济36".split(" ");
assert.deepEqual(Array.from(H, h => h.name + h.up + h.lo), kingWenPairs, "the 64 hexagrams must follow King Wen order with canonical trigram pairs");
for (const h of H) {
  assert.ok(h.yao.length === 6 || ((h.n === 1 || h.n === 2) && h.yao.length === 7), "invalid line count in " + h.name);
  assert.ok(h.ci && h.xiang && h.da, "missing core text in " + h.name);
}
assert.equal(yaoName(H[0], 6), "用九", "乾卦 special line must be named 用九");
assert.equal(yaoName(H[1], 6), "用六", "坤卦 special line must be named 用六");
for (const key of ["ys", "he", "tk", "ts", "yk"]) {
  assert.equal(REL[key].length, 2, "relationship label and explanation required for " + key);
  assert.ok(REL[key][0] && REL[key][1], "empty relationship explanation for " + key);

}

let combinations = 0;
for (let upper = 1; upper <= 8; upper++) {
  for (let lower = 1; lower <= 8; lower++) {
    for (let movingLine = 1; movingLine <= 6; movingLine++) {
      const result = analyze(cast(upper, lower, movingLine, {}));
      assert.ok(result.ben && result.hu && result.bian && result.cuo && result.zong);
      const changed = bitsOf(result.ben).split("");
      changed[movingLine - 1] = changed[movingLine - 1] === "1" ? "0" : "1";
      const expectedChanged = H.find(h => bitsOf(h) === changed.join(""));
      assert.equal(result.bian.name, expectedChanged.name, "moving-line transformation for " + upper + "/" + lower + "/" + movingLine);
      const mutualSource = result.ben.n === 1 || result.ben.n === 2 ? bitsOf(result.bian) : bitsOf(result.ben);
      const expectedMutualBits = mutualSource.slice(1, 4) + mutualSource.slice(2, 5);
      const expectedMutual = H.find(h => bitsOf(h) === expectedMutualBits);
      assert.equal(result.hu.name, expectedMutual.name, "mutual hexagram rule for " + upper + "/" + lower + "/" + movingLine);
      for (const key of ["yong", "hu1", "hu2", "bian"]) {
        assert.ok(["ys", "he", "tk", "ts", "yk"].includes(result.r[key]), "invalid relation " + key);
      }
      if (movingLine <= 3) {
        assert.equal(result.ti, upper, "lower moving line: upper trigram is body");
        assert.equal(result.yong, lower, "lower moving line: lower trigram is use");
      } else {
        assert.equal(result.ti, lower, "upper moving line: lower trigram is body");
        assert.equal(result.yong, upper, "upper moving line: upper trigram is use");
      }
      combinations++;
    }
  }
}
assert.equal(numMoveSum(7, 0, 9, true), 16, "one-number method must use the hour only once");
assert.equal(numMoveSum(7, 5, 9, true), 21, "two-number method optionally adds the hour");
assert.equal(numMoveSum(7, 5, 9, false), 12, "two-number method can omit the hour");
assert.equal(wordMoveSum(7, 5, 9), 12, "character divination moving line uses only the two trigram values");
assert.equal(validWordParts(1, 0, 1), true, "a one-character word may have no stroke on one side");
assert.equal(validWordParts(1, 0, 0), false, "a one-character word must contain at least one stroke");
assert.equal(validWordParts(2, 0, 3), false, "multi-character groups must both contain values");
assert.equal(isWhole(3), true, "positive integer inputs are valid");
assert.equal(isWhole(3.5), false, "fractional inputs must not be silently truncated");
assert.equal(isWhole(0), false, "ordinary number inputs must be positive");
assert.equal(isWhole(0, true), true, "a one-character side may have zero strokes");
assert.equal(isWhole(-1, true), false, "stroke counts cannot be negative");
assert.equal(yearBranch(2024), 5, "2024 is 辰 year");
assert.equal(yearBranch(2025), 6, "2025 is 巳 year");
assert.equal(yearBranch(2026), 7, "2026 is 午 year");
const leapMonth=lunarParts("bis 4","2","2026");
assert.equal(leapMonth.m,4,"leap month labels must retain their numeric month");
assert.equal(leapMonth.leap,true,"Chinese calendar leap month must be detected");
const normalMonth=lunarParts("M01","2","2026");
assert.equal(normalMonth.m,1,"prefixed month labels must parse their number");
assert.equal(normalMonth.leap,false,"a month prefix is not itself a leap-month marker");
assert.equal(lunarParts("13","2","2026"),null,"out-of-range lunar months must be rejected");
assert.equal(hourNum(0), 1, "midnight belongs to 子 hour");
assert.equal(hourNum(1), 2, "01:00 belongs to 丑 hour");
assert.equal(hourNum(3), 3, "03:00 belongs to 寅 hour");
assert.equal(hourNum(22), 12, "22:00 belongs to 亥 hour");
assert.equal(hourNum(23), 1, "23:00 returns to 子 hour");
assert.equal(mod(6, 6), 6, "a zero remainder for moving-line division maps to the sixth line");
assert.equal(mod(8, 8), 8, "a zero remainder for trigram division maps to 坤");
assert.equal(mod(14, 6), 2, "non-zero moving-line remainders are preserved");
assert.ok(html.includes("填写第三个数前，请先填写第二个数"), "three-number method must reject a missing second number");
assert.deepEqual(Array.from(splitWordValues([1, 4, 3, 3, 1, 1])), [8, 5], "classic 今日動靜如何 example splits into 8 and 5");
assert.equal(wordMoveSum(...splitWordValues([1, 4, 3, 3, 1, 1])) % 6, 1, "classic six-character example moves the first line");
assert.deepEqual(Array.from(splitWordValues(Array(11).fill(1))), [5, 6], "eleven-character method splits by count, not tones");
assert.deepEqual(Array.from(splitWordValues([7, 8])), [7, 8], "西林寺 source example preserves its recorded stroke counts");
assert.equal(wordMoveSum(7, 8) % 6, 3, "西林寺 source example preserves third-line movement");
assert.ok(html.includes("现代规范笔画为六画"), "the 西林寺 stroke-count discrepancy must be disclosed");

const guanmei = analyze(cast(2, 3, 1, {}));
assert.equal(guanmei.ben.name, "革");
assert.equal(guanmei.hu.name, "姤");
assert.equal(guanmei.bian.name, "咸");
assert.equal(guanmei.ti, 2, "观梅占: 兑为体");
assert.equal(guanmei.yong, 3, "观梅占: 离为用");
assert.equal(guanmei.r.yong, "yk", "火克金");
assert.equal(relationText("木","火"), "木生火", "mutual wood must be shown generating the original use fire");
assert.equal(relationText("火","金"), "火克金", "the original use fire must be shown controlling the body metal");
assert.ok(html.includes("互卦下卦与本卦用卦"), "AI analysis context must include mutual-to-use element flow");
assert.ok(html.includes("古入声") && html.includes("手动将“日”设为4"), "classical tone case must disclose the historical entering-tone limitation and manual correction");
const mudan = analyze(cast(1, 5, 5, {}));
assert.equal(mudan.ben.name, "姤", "牡丹占: 天风姤");
assert.equal(mudan.hu.name, "乾", "牡丹占: 互见重乾");
assert.equal(mudan.bian.name, "鼎", "牡丹占: 五爻变鼎");
assert.equal(mudan.ti, 5, "牡丹占: 巽木为体");
assert.equal(mudan.yong, 1, "牡丹占: 乾金为用");
assert.equal(mudan.r.yong, "yk", "牡丹占: 乾金克巽木");


// 《梅花易数》卷一“乾坤无互，互其变卦”：纯乾、纯坤先变，再取互卦。
for (const pure of [1, 2]) {
  for (let movingLine = 1; movingLine <= 6; movingLine++) {
    const result = analyze(cast(pure === 1 ? 1 : 8, pure === 1 ? 1 : 8, movingLine, {}));
    const changedBits = bitsOf(result.bian);
    const expectedMutualBits = changedBits.slice(1, 4) + changedBits.slice(2, 5);
    const expectedMutual = H.find(h => bitsOf(h) === expectedMutualBits);
    assert.ok(expectedMutual, "expected mutual hexagram for pure Qian/Kun");
    assert.equal(result.hu.name, expectedMutual.name, "pure Qian/Kun must take mutual from changed hexagram");
  }
}

console.log("PASS: 64 hexagrams; " + combinations + " cast combinations; 观梅占 regression; 体用 and 用九/用六 labels.");
