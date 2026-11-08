// src/.vuepress/utils/ipa.ts

/**
 * 基础辅音映射表
 */
const ipaLookup: Record<string, string> = {
  "p": "p", "b": "b", "m": "m", "f": "f", "v": "v", "w": "w",
  "t": "t", "d": "d", "ţ": "θ", "ḑ": "ð", "s": "s", "z": "z",
  "c": "ts", "ẓ": "dz", "š": "ʃ", "ž": "ʒ", "č": "tʃ", "j": "dʒ",
  "ç": "ç", "y": "j", "k": "k", "g": "g", "ň": "ŋ", "ř": "ʁ",
  "'": "ʔ", "ʼ": "ʔ", "h": "h", "ļ": "ɬ", "l": "l",
};

/**
 * 带重音符号的元音映射表
 * 【修正】：移除了 ì 和 ù，因为它们仅代表不重读的长元音
 */
const sAccent: Record<string, string> = {
  "a": "á", "e": "é", "i": "í", "o": "ó", "u": "ú",
  "ä": "â", "ë": "ê", "ö": "ô", "ü": "û"
};

/**
 * 合法的双元音集合
 */
const sDip = ["ai", "ei", "ëi", "oi", "ui", "au", "eu", "ëu", "ou", "iu"];

/**
 * 所有的元音字符集合（包含 ì 和 ù）
 */
const vowels = [
  "a","e","i","o","u","ä","ë","ö","ü",
  "á","é","í","ó","ú","â","ê","ô","û","ì","ù"
];

const isVowel = (c: string) => vowels.includes(c);

/**
 * 将 Ithkuil 罗马字转写为 IPA
 * @param word 待转写的 Ithkuil 词汇
 * @param sentenceInitial 是否处于句首（触发 çë- 前缀重音剥离规则）
 */
export function getIPA(word: string, sentenceInitial: boolean = false): string {
  if (!word) return "";

  let ipa = "";
  let skipNext = false;

  const lowerWord = word.toLowerCase();

  // ==========================================
  // 1. 预扫描：计算重音位置与音节
  // ==========================================
  let stressIndices: number[] = [];
  const vowelGroupIndices: { index: number, isAccented: boolean, isPrefix: boolean, isGrave: boolean }[] = [];
  let preSkip = false;

  for (let i = 0; i < lowerWord.length; i++) {
    if (preSkip) { preSkip = false; continue; }
    const char = lowerWord.charAt(i);
    const nextChar = lowerWord.charAt(i + 1);

    if (char === "'") continue;

    if (isVowel(char)) {
      // 检测句首前缀 çë- (§11.8)
      const isPrefixE = sentenceInitial &&
                        i === 1 &&
                        lowerWord.charAt(0) === "ç" &&
                        (char === "ë" || char === "e");

      // 【修正】：ì 和 ù 属于明示非重读音节
      const isGrave = char === "ì" || char === "ù";

      vowelGroupIndices.push({
        index: i,
        isAccented: Object.values(sAccent).includes(char),
        isPrefix: isPrefixE,
        isGrave: isGrave
      });

      const nextV = Object.values(sAccent).includes(nextChar)
        ? Object.keys(sAccent).find(k => sAccent[k] === nextChar)
        : nextChar;

      if (sDip.includes(char + nextChar)) {
        preSkip = true;
      } else if (char === nextChar || char === nextV) {
        preSkip = true;
      }
    }
  }

  // 【修正】：过滤掉前缀元音和明示非重读的 ì/ù 元音
  const validVowelGroups = vowelGroupIndices.filter(v => !v.isPrefix && !v.isGrave);
  const targetGroups = validVowelGroups.length > 0 ? validVowelGroups : vowelGroupIndices.filter(v => !v.isPrefix);

  // 如果依然为空，回退到全部
  const finalGroups = targetGroups.length > 0 ? targetGroups : vowelGroupIndices;

  if (finalGroups.length === 1) {
    stressIndices.push(finalGroups[0].index);
  } else if (finalGroups.length > 1) {
    const accentedVowels = finalGroups.filter(v => v.isAccented);
    if (accentedVowels.length > 0) {
      accentedVowels.forEach(v => stressIndices.push(v.index));
    } else {
      // 默认多音节重音落在倒数第二音节
      stressIndices.push(finalGroups[finalGroups.length - 2].index);
    }
  }

  // 词首元音前默认存在声门塞音 ʔ
  if (isVowel(lowerWord.charAt(0)) && lowerWord.charAt(0) !== "ì" && lowerWord.charAt(0) !== "ù") {
    ipa += "ʔ";
  }

  // ==========================================
  // 2. 逐字转写
  // ==========================================
  for (let i = 0; i < lowerWord.length; i++) {
    if (skipNext) {
      skipNext = false;
      continue;
    }

    const char = lowerWord.charAt(i);
    const nextChar = lowerWord.charAt(i + 1);
    const prevChar = lowerWord.charAt(i - 1);
    const originalChar = word.charAt(i);

    if (stressIndices.includes(i) && char !== "'") {
      ipa += "ˈ";
    }

    if (char === " ") {
      ipa += " ";
    } else if (char === "-") {
      ipa += "-";

    // ==========================================
    // 3. 处理特殊辅音同化与组合 (§1.2.2 & §1.4)
    // ==========================================
    } else if (char === "n") {
      ipa += ["k", "g", "x"].includes(nextChar) ? "ŋ" : "n";
    } else if (char === "r" && nextChar !== "r") {
      ipa += isVowel(nextChar) ? "ɾ" : "ɹ";
    } else if (char + nextChar === "rr") {
      ipa += "r"; skipNext = true;
    } else if (char + nextChar === "řř") {
      ipa += "ʁː"; skipNext = true;
    } else if (["hl", "hr", "hm", "hn", "hň"].includes(char + nextChar)) {
      const voicelessMap: Record<string, string> = {
        "hl": "ɬ", "hr": "ɾ̥", "hm": "m̥", "hn": "n̥", "hň": "ŋ̊"
      };
      ipa += voicelessMap[char + nextChar];
      skipNext = true;
    } else if (["ph", "th", "kh", "ch", "čh"].includes(char + nextChar)) {
      const isBetweenVowels = isVowel(prevChar) && isVowel(nextChar);
      if (!isBetweenVowels) {
        ipa += (ipaLookup[char] || char) + "ʰ";
        skipNext = true;
      } else {
        ipa += ipaLookup[char] || char;
      }

    // ==========================================
    // 4. 处理声门塞音与过渡元音 (§1.2.2 Epenthetic Vowel)
    // ==========================================
    } else if (char === "'") {
      ipa += "ʔ";
      if (nextChar && !isVowel(nextChar) && nextChar !== " " && nextChar !== "-") {
        ipa += "(ɨ)";
      }

    // ==========================================
    // 5. 处理长辅音 / 双写塞擦音 (§1.4)
    // ==========================================
    } else if (char === nextChar && ipaLookup[char]) {
      const isAffricate = ["c", "č", "j", "ż"].includes(char);
      if (isAffricate) {
        const isIntervocalic = isVowel(prevChar) && isVowel(lowerWord.charAt(i + 2));
        if (isIntervocalic) {
          ipa += `${ipaLookup[char].split('')[0]}t${ipaLookup[char].split('').slice(1).join('')}`;
        } else {
          ipa += ipaLookup[char].slice(0, -1) + ipaLookup[char].slice(-1) + ipaLookup[char].slice(-1);
        }
      } else {
        ipa += ipaLookup[char] + "ː";
      }
      skipNext = true;

    // ==========================================
    // 6. 处理元音 (§1.2.1)
    // ==========================================
    } else if (isVowel(char)) {

      // 【修正】：优先处理带抑音符的 ì 和 ù，它们直接输出不重读的长元音
      if (char === "ì") {
        ipa += "iː";
        continue;
      }
      if (char === "ù") {
        ipa += "uː";
        continue;
      }

      if (sDip.includes(char + nextChar)) {
        const glide = nextChar === 'i' ? 'ɪ̯' : 'ʊ̯';
        let baseIPA = char;
        if (char === 'ë') baseIPA = 'ʌ';
        if (char === 'e') baseIPA = 'e';
        if (char === 'o') baseIPA = 'o';

        ipa += baseIPA + glide;
        skipNext = true;
        continue;
      }

      let v = char;
      if (Object.values(sAccent).includes(char)) {
        v = Object.keys(sAccent).find(k => sAccent[k] === char) || char;
      }

      const nextV = Object.values(sAccent).includes(nextChar)
        ? Object.keys(sAccent).find(k => sAccent[k] === nextChar)
        : nextChar;

      if (v === nextV) {
        ipa += (v === "ä" ? "æ" : v === "ë" ? "ʌ" : v) + "ː";
        skipNext = true;
        continue;
      }

      const isBivocalicStart = isVowel(nextChar);

      if (v === "ä") {
        ipa += "æ";
      } else if (v === "ë") {
        ipa += "ʌ";
      } else if (v === "a") {
        ipa += "a";
      } else if (v === "e") {
        ipa += isBivocalicStart ? "e" : "ɛ";
      } else if (v === "i") {
        if (nextChar === "y" || prevChar === "y") ipa += "ɪ";
        else ipa += "i";
      } else if (v === "o") {
        ipa += isBivocalicStart ? "o" : "ɔ";
      } else if (v === "ö") {
        ipa += isBivocalicStart ? "ø" : "œ";
      } else if (v === "u") {
        if (nextChar === "w" || prevChar === "w") ipa += "ʊ";
        else ipa += "u";
      } else if (v === "ü") {
        ipa += (["w", "y"].includes(nextChar) || ["w", "y"].includes(prevChar)) ? "ʉ" : "y";
      } else {
        ipa += ipaLookup[v] || v;
      }

    // ==========================================
    // 7. 普通辅音
    // ==========================================
    } else if (ipaLookup[char]) {
      ipa += ipaLookup[char];
    } else {
      ipa += originalChar;
    }
  }

  return ipa;
}