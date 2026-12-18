// i18n 国际化工具
// 简体文言不单独维护词典：加载语言资源时把 lzh.json 逐字转换为简体。
// toSimplified 由 ./simplified.js 提供：index.html 在本脚本之前以普通脚本加载它。
const derivedLanguages = { lzh_hans: 'lzh' };
const sourceLanguage = code => derivedLanguages[code] || code;
// 界面语言清单与同域其它工具保持一致，语言代码同时作为资源文件名和共享记录的值。
const LANGUAGE_CODES = ['zh_hans', 'zh_meme', 'zh_hant', 'yue', 'lzh', 'lzh_hans', 'ja', 'ko', 'en_us', 'ru', 'id', 'de'];
const LANGUAGE_LABELS = {
  zh_hans: '简体中文',
  zh_meme: '梗体中文',
  zh_hant: '繁體中文',
  yue: '粵語',
  lzh: '文言',
  lzh_hans: '简体文言',
  ja: '日本語',
  ko: '한국어',
  en_us: 'English (US)',
  ru: 'Русский',
  id: 'Bahasa Indonesia',
  de: 'Deutsch'
};
// 各语言对应的页面 locale，用于更新 <html lang>
const LANGUAGE_LOCALES = {
  zh_hans: 'zh-CN', zh_meme: 'zh-CN', zh_hant: 'zh-TW', yue: 'yue-Hant-HK', lzh: 'lzh-Hant', lzh_hans: 'lzh-Hans',
  ja: 'ja-JP', ko: 'ko-KR', en_us: 'en-US', ru: 'ru-RU', id: 'id-ID', de: 'de-DE'
};
// Open Graph 的 og:locale 取值，与壁纸生成器的 SEO 规则一致
const OG_LOCALES = {
  zh_hans: 'zh_CN', zh_meme: 'zh_CN', zh_hant: 'zh_TW', yue: 'yue_HK',
  lzh: 'lzh', lzh_hans: 'lzh_Hans', ja: 'ja_JP', ko: 'ko_KR',
  en_us: 'en_US', ru: 'ru_RU', id: 'id_ID', de: 'de_DE'
};
// 简体文言与其它语言一样使用独立资源文件
const isLanguage = code => LANGUAGE_CODES.indexOf(code) !== -1;
// FAQ 配图目前只有中/英/日三张示例，其余语言复用最接近的一张
const FAQ_IMAGES = { zh: './static/img/qa/qa2-zh.webp', ja: './static/img/qa/qa2-ja.webp', en: './static/img/qa/qa2-en.webp' };
const FAQ_IMAGE_GROUPS = { zh_hans: 'zh', zh_meme: 'zh', zh_hant: 'zh', yue: 'zh', lzh: 'zh', lzh_hans: 'zh', ja: 'ja' };

const i18n = {
  // 当前语言
  currentLang: 'zh_hans',
  // 语言数据
  langData: {},
  // 简体中文基础词典，缺键时兜底
  baseLangData: {},
  // 已加载词典缓存，避免重复请求
  dictionaries: new Map(),
  // 切换令牌：慢请求返回时若已切换语言，丢弃旧结果
  loadToken: 0,

  // 初始化i18n
  async init(lang = 'zh_hans') {
    this.baseLangData = await this.loadDictionary('zh_hans').catch(error => {
      console.error('Error loading base language data:', error);
      return {};
    });
    const applied = await this.loadLangData(lang);
    if (!applied && lang !== 'zh_hans') {
      await this.loadLangData('zh_hans');
    }
    return this.currentLang;
  },

  // 读取并缓存语言资源
  async loadDictionary(code) {
    if (this.dictionaries.has(code)) return this.dictionaries.get(code);
    const response = await fetch(`./static/i18n/${sourceLanguage(code)}.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const raw = await response.json();
    if (!derivedLanguages[code]) {
      const data = raw;
      this.dictionaries.set(code, data);
      return data;
    }
    // 嵌套结构只对字符串值做繁→简转换，键与层级保持原样
    const convert = node => {
      if (typeof node === 'string') return toSimplified(node);
      if (Array.isArray(node)) return node.map(convert);
      if (node && typeof node === 'object') {
        const result = {};
        for (const key of Object.keys(node)) result[key] = convert(node[key]);
        return result;
      }
      return node;
    };
    const data = convert(raw);
    this.dictionaries.set(code, data);
    return data;
  },

  // 加载语言数据
  async loadLangData(lang) {
    const ticket = ++this.loadToken;
    try {
      const data = await this.loadDictionary(lang);
      if (ticket !== this.loadToken) return false;
      this.langData = data;
      this.currentLang = lang;
      this.updateUI();
      // 语言确定后写回地址栏，刷新或分享后保持同一语言
      syncLanguageParam(lang);
      return true;
    } catch (error) {
      if (ticket === this.loadToken) {
        console.error('Error loading language data:', error);
      }
      return false;
    }
  },

  // 切换语言：加载成功后再保存记录，失败保持原界面
  async changeLang(lang) {
    if (!isLanguage(lang)) return false;
    if (lang === this.currentLang) {
      this.syncLanguageSelector(lang);
      return true;
    }
    const applied = await this.loadLangData(lang);
    if (!applied) {
      this.syncLanguageSelector(this.currentLang);
      return false;
    }
    saveLanguageCookie(lang);
    this.syncLanguageSelector(lang);
    return true;
  },

  // 获取翻译文本：当前词典 → 简体中文基础词典 → 调用方默认值
  t(key, defaultValue = '') {
    const value = this.lookup(this.langData, key);
    if (typeof value === 'string') return value;
    const base = this.lookup(this.baseLangData, key);
    if (typeof base === 'string') return base;
    return defaultValue;
  },

  lookup(data, key) {
    let result = data;
    const keys = key.split('.');
    for (const k of keys) {
      if (!result || typeof result !== 'object' || result[k] === undefined) return undefined;
      result = result[k];
    }
    return result;
  },

  // 语言按钮的提示文案：中文/日文/韩文用全角冒号，其它语言用半角冒号 + 空格
  languageHint(code) {
    const label = this.t('language.label', '语言');
    const name = this.t(`language.${code}`, LANGUAGE_LABELS[code] || '');
    const cjk = /[\u3000-\u303f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/.test(label);
    return `${label}${cjk ? '：' : ': '}${name}`;
  },

  // 同步语言菜单选中项与触发器提示（与同域其它工具一致：下拉菜单单选态）
  syncLanguageSelector(code) {
    const langMenu = document.querySelector('.language-menu');
    if (langMenu) {
      if (!langMenu.hasAttribute('selects')) langMenu.setAttribute('selects', 'single');
      if (langMenu.value !== code) langMenu.value = code;
      langMenu.querySelectorAll('mdui-menu-item').forEach(function(item) {
        item.selected = item.getAttribute('value') === code;
      });
    }
    const langTrigger = document.querySelector('.language-dropdown [slot="trigger"]');
    if (langTrigger) {
      const text = this.languageHint(code);
      langTrigger.setAttribute('aria-label', text);
      const tooltip = langTrigger.querySelector('mdui-tooltip');
      if (tooltip) tooltip.setAttribute('content', text);
    }
  },
  
  // 更新UI
  updateUI() {
    // 同步页面语言标记和搜索信息
    document.documentElement.lang = LANGUAGE_LOCALES[this.currentLang] || 'zh-CN';
    document.documentElement.dataset.fontLang = this.currentLang;
    const description = this.t('meta.description', '我的世界基岩版音乐唱片替换工具，支持上传ogg格式音频和PNG格式图片，生成mcpack资源包');
    const keywords = this.t('meta.keywords', 'Minecraft,我的世界,基岩版,Bedrock,音乐,唱片,替换,工具,mcpack,资源包,音乐包');
    const appName = this.t('title', '我的世界音乐唱片替换工具（基岩版）');
    // 标题结尾与壁纸生成器保持一致，统一带上站点署名后缀。
    const pageTitle = `${appName} - Minecraft(我的世界)MCNeko中文论坛`;
    const setMeta = (selector, value) => {
      if (typeof value !== 'string' || value === '') return;
      const element = document.querySelector(selector);
      if (element) element.setAttribute('content', value);
    };
    // 整组 SEO 元信息随语言同步，结构对齐壁纸生成器 / 成就生成器
    setMeta('meta[name="description"]', description);
    setMeta('meta[name="keywords"]', keywords);
    setMeta('meta[property="og:title"]', pageTitle);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:site_name"]', appName);
    setMeta('meta[property="og:locale"]', OG_LOCALES[this.currentLang]);
    setMeta('meta[name="twitter:title"]', pageTitle);
    setMeta('meta[name="twitter:description"]', description);
    const structured = document.getElementById('structuredData');
    if (structured) {
      try {
        const data = JSON.parse(structured.textContent);
        data.name = appName;
        data.description = description;
        structured.textContent = JSON.stringify(data);
      } catch { /* JSON-LD 解析失败时保留静态内容 */ }
    }

    // 更新页面标题
    document.title = pageTitle;
    
    // 更新头部标题
    const headerTitle = document.querySelector('h1');
    if (headerTitle) {
      headerTitle.textContent = this.t('header.title', 'Minecraft Music Disc Replacement Tool');
    }

    // 信息区折叠标题
    const infoTitle = document.getElementById('infoTitle');
    if (infoTitle) {
      infoTitle.textContent = this.t('info.toggle', '信息');
    }

    // 页脚链接（QQ群组 / 更多工具）
    document.querySelectorAll('.site-footer [data-i18n]').forEach(function(element) {
      element.textContent = this.t(element.getAttribute('data-i18n'), element.textContent);
    }, this);

    // 页脚署名（文案含链接，按 HTML 写入，避免显示成纯文本）
    document.querySelectorAll('.site-footer [data-i18n-html]').forEach(function(element) {
      element.innerHTML = this.t(element.getAttribute('data-i18n-html'), element.innerHTML);
    }, this);
    
    // 加载遮罩里的 FFmpeg 库提示
    const ffmpegLoadingText = document.getElementById('ffmpegLoading');
    if (ffmpegLoadingText) {
      ffmpegLoadingText.textContent = this.t('ffmpeg.loading_library', '正在加载FFmpeg库...');
    }
    
    // 更新信息部分
    const infoToggle = document.querySelector('.info-toggle');
    if (infoToggle) {
      const infoCollapse = document.getElementById('infoCollapse');
      const infoOpen = Array.isArray(infoCollapse?.value)
        ? infoCollapse.value.includes('info')
        : infoCollapse?.value === 'info';
      infoToggle.innerHTML = `<span>${this.t('info.toggle', 'Information')}</span><span class="material-symbols-outlined toggle-icon${infoOpen ? ' is-open' : ''}" aria-hidden="true">expand_more</span>`;
    }
    
    // 更新信息内容
    const infoContent = document.querySelector('.info-content');
    if (infoContent) {
      // 开发者
      const devElement = infoContent.querySelector('p:nth-child(1)');
      if (devElement) {
        devElement.innerHTML = `${this.t('info.developer', 'Developer:')} <a href="https://meowco.cn" target="_blank">Meowco</a>`;
      }
      
      // 社区
      const communityElement = infoContent.querySelector('p:nth-child(2)');
      if (communityElement) {
        communityElement.innerHTML = `${this.t('info.community', 'Community:')} <a href="https://www.mcneko.com" target="_blank">www.mcneko.com</a>`;
      }
      
      // 源代码
      const sourceElement = infoContent.querySelector('p:nth-child(3)');
      if (sourceElement) {
        sourceElement.innerHTML = `${this.t('info.source_code', 'Source code:')} <a href="https://github.com/nkqa/cd-record-pack-generator/" target="_blank" rel="nofollow">GitHub</a>`;
      }
      
      // 网站用途
      const purposeElement = infoContent.querySelector('h3:nth-child(4)');
      if (purposeElement) {
        purposeElement.textContent = this.t('info.what_is_this', 'What is the purpose of this website?');
      }
      const purposeDescElement = infoContent.querySelector('p:nth-child(5)');
      if (purposeDescElement) {
        purposeDescElement.textContent = this.t('info.what_is_this_desc', 'This website provides a function to generate Minecraft Bedrock Edition disc replacements');
      }
      
      // 使用方法
      const howElement = infoContent.querySelector('h3:nth-child(6)');
      if (howElement) {
        howElement.textContent = this.t('info.how_to_use', 'How to use this tool?');
      }
      const howDescElement = infoContent.querySelector('p:nth-child(7)');
      if (howDescElement) {
        howDescElement.textContent = this.t('info.how_to_use_desc', 'Just upload audio in ogg format, please note the maximum supported duration below');
      }
      
      // 上传问题
      const uploadIssueElement = infoContent.querySelector('h3:nth-child(8)');
      if (uploadIssueElement) {
        uploadIssueElement.textContent = this.t('info.why_cant_upload', 'Why can\'t I upload or download?');
      }
      const uploadIssueDesc1Element = infoContent.querySelector('p:nth-child(9)');
      if (uploadIssueDesc1Element) {
        uploadIssueDesc1Element.innerHTML = this.t('info.why_cant_upload_desc1', 'Please use a Chromium-based browser, such as Google Chrome or Microsoft Edge');
      }
      const uploadIssueDesc2Element = infoContent.querySelector('p:nth-child(10)');
      if (uploadIssueDesc2Element) {
        uploadIssueDesc2Element.textContent = this.t('info.why_cant_upload_desc2', 'Please ensure you upload the correct format');
      }
      
      // 格式转换
      const formatElement = infoContent.querySelector('h3:nth-child(11)');
      if (formatElement) {
        formatElement.textContent = this.t('info.not_ogg_format', 'My audio format is not ogg, is there a tool to convert format?');
      }
      const formatDescElement = infoContent.querySelector('p:nth-child(12)');
      if (formatDescElement) {
        // 整段设为锚点链接，所有语言共用同一套 DOM，不再按译文短语匹配
        const descText = this.t('info.not_ogg_format_desc', 'Yes, click here to view');
        formatDescElement.innerHTML = `<a href="#convert-tools" onclick="smoothScroll('convert-tools'); return false;">${descText}</a>`;
      }
      
      // 感谢
      const thanksElement = infoContent.querySelector('h3:nth-child(13)');
      if (thanksElement) {
        thanksElement.textContent = this.t('info.thanks', 'Thanks');
      }
      const thanksDescElement = infoContent.querySelector('p:nth-child(14)');
      if (thanksDescElement) {
        // 只给译文里的链接词加锚点，各语言通过 info.video 提供该词
        const videoWord = this.t('info.video', '此视频');
        const thanksText = this.t('info.thanks_desc', 'Thanks to this video for inspiring me and providing files');
        thanksDescElement.innerHTML = videoWord && thanksText.indexOf(videoWord) !== -1
          ? thanksText.split(videoWord).join(`<a href="https://www.bilibili.com/video/BV1DSBRYrE6N/" target="_blank" rel="nofollow">${videoWord}</a>`)
          : thanksText;
      }
      
      // 常见问题
      const faqElement = infoContent.querySelector('h3:nth-child(15)');
      if (faqElement) {
        faqElement.textContent = this.t('info.faq', 'Frequently Asked Questions');
      }
      const faqDescElement = infoContent.querySelector('p:nth-child(16)');
      if (faqDescElement) {
        // 同格式转换说明，整段作为 FAQ 锚点链接
        const faqText = this.t('info.faq_desc', 'Yes, click here to view');
        faqDescElement.innerHTML = `<a href="#faq" onclick="smoothScroll('faq'); return false;">${faqText}</a>`;
      }
    }
    
    // 更新上传部分标题
    const uploadTitle = document.querySelector('.upload-section h2');
    if (uploadTitle) {
      uploadTitle.textContent = this.t('upload.title', 'Upload Music Files');
    }
    
    // 更新文件输入标签
    const fileInputs = document.querySelectorAll('.file-input label');
    fileInputs.forEach((label, index) => {
      // 基于位置和结构识别标签，不依赖于当前文本内容
      const parent = label.parentElement;
      const input = parent.querySelector('input');
      
      // 识别音乐包图标标签
      if (input && input.type === 'file' && input.id === 'iconFile') {
        label.textContent = this.t('upload.icon_label', 'Music pack icon');
      }
      // 识别音乐包名称标签
      else if (label.getAttribute('for') === 'zipNameInput' || (input && input.type === 'text' && input.id === 'zipNameInput')) {
        label.textContent = this.t('upload.pack_name', 'Music pack name');
      }
    });
    
    // 更新FAQ区域
    const faqSection = document.querySelector('.faq-section');
    if (faqSection) {
      // 更新FAQ标题
      const faqTitle = faqSection.querySelector('h3');
      if (faqTitle) {
        faqTitle.textContent = this.t('faq.title', 'Frequently Asked Questions');
      }
      
      // FAQ 只保留一个区块，按当前语言填入译文
      const faqLanguage = document.querySelector('#faq-current');
      if (faqLanguage) {
        const faqLanguageTitle = faqLanguage.querySelector('h4');
        if (faqLanguageTitle) {
          faqLanguageTitle.textContent = LANGUAGE_LABELS[this.currentLang] || '';
        }
        const faqItem = faqLanguage.querySelector('.faq-item');
        if (faqItem) {
          const question = faqItem.querySelector('p:nth-child(1)');
          if (question) {
            const questionText = this.t('faq.question', 'Q1：为什么我在物品栏里查了填入的自定义描述名查不到？');
            const strong = question.querySelector('strong');
            if (strong) {
              strong.textContent = questionText;
            } else {
              question.textContent = questionText;
            }
          }
          const answer = faqItem.querySelector('p:nth-child(2)');
          if (answer) {
            answer.textContent = this.t('faq.answer', 'A1：您需要输入的是“音乐唱片”，然后才能查找。');
          }
          const image = faqItem.querySelector('img');
          if (image) {
            image.src = FAQ_IMAGES[FAQ_IMAGE_GROUPS[this.currentLang] || 'en'];
            image.alt = this.t('faq.image_alt', this.t('faq.title', 'Frequently Asked Questions'));
          }
        }
      }
    }
    
    // 更新自定义上传按钮文本
    const customBtns = document.querySelectorAll('.custom-btn');
    customBtns.forEach(btn => {
      const parent = btn.parentElement;
      const input = parent.querySelector('input[type="file"]');
      
      // 识别音频选择按钮
        if (input && input.id && input.id.startsWith('oggFile_')) {
          // 检查是否有保存的音频文件信息
          if (window.lastValidAudioFiles && window.lastValidAudioFiles[input.id]) {
            const lastValidFile = window.lastValidAudioFiles[input.id];
            const displayName = lastValidFile.originalName || lastValidFile.name;
            if (lastValidFile.isConverted) {
              btn.textContent = `${this.t('upload.selected_audio', '已选择音频：')}${displayName}${this.t('upload.converted', '（已转换）')}`;
            } else {
              btn.textContent = `${this.t('upload.selected_audio', '已选择音频：')}${displayName}`;
            }
          } else {
            btn.textContent = this.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
          }
        }
      // 识别图标选择按钮
      else if (input && input.id === 'iconFile') {
        // 检查是否有保存的图标文件信息
        if (window.lastValidIconFile) {
          const lastValidIconName = window.lastValidIconFile.originalName || window.lastValidIconFile.name || 'pack_icon.png';
          if (window.lastValidIconFile.isConverted) {
            btn.textContent = `${this.t('upload.selected_icon', '已选择图标：')}${lastValidIconName}${this.t('upload.converted', '（已转换）')}`;
          } else {
            btn.textContent = `${this.t('upload.selected_icon', '已选择图标：')}${lastValidIconName}`;
          }
        } else {
          btn.textContent = this.t('upload.select_icon', '选择图标');
        }
      }
      // 识别物品展示图按钮
        else if (input && input.id && input.id.startsWith('imageFile_')) {
          // 检查是否有保存的图片文件信息
          if (window.lastValidImageFiles && window.lastValidImageFiles[input.id]) {
            const lastValidFile = window.lastValidImageFiles[input.id];
            const displayName = lastValidFile.originalName || lastValidFile.name;
            if (lastValidFile.isConverted) {
              btn.textContent = `${this.t('upload.selected_image', '已选择图片：')}${displayName}${this.t('upload.converted', '（已转换）')}`;
            } else {
              btn.textContent = `${this.t('upload.selected_image', '已选择图片：')}${displayName}`;
            }
          } else {
              btn.textContent = this.t('upload.item_image', '选择物品展示图（不上传即为保持原版材质）');
            }
        }
    });
    
    // 更新时长警告
    const durationWarnings = document.querySelectorAll('.duration-warning');
    durationWarnings.forEach(warning => {
      const text = warning.textContent;
      const time = text.match(/\d+:\d+/);
      if (time) {
        warning.textContent = `${this.t('upload.duration_warning', 'The maximum duration for this music cannot exceed')} ${time[0]}`;
      }
    });
    
    // 更新描述输入框占位符
    const descInputs = document.querySelectorAll('[id^="desc_"]');
    descInputs.forEach(input => {
      input.placeholder = this.t('upload.custom_desc', 'Custom description');
    });
    
    // 更新音乐包名称输入框标签与占位符
    const zipNameInput = document.getElementById('zipNameInput');
    if (zipNameInput) {
      zipNameInput.label = this.t('upload.pack_name', 'Music pack name');
      zipNameInput.placeholder = this.t('upload.pack_name_placeholder', 'If not entered, the name of the first uploaded file will be used');
    }
    
    // 更新生成按钮
    const packBtn = document.getElementById('packBtn');
    if (packBtn) {
      packBtn.textContent = this.t('buttons.generate', 'Generate mcpack music pack');
    }
    
    // 更新注意事项
    const noticeSection = document.querySelector('.notice-section');
    if (noticeSection) {
      const noticeTitle = noticeSection.querySelector('h3');
      if (noticeTitle) {
        noticeTitle.textContent = this.t('notices.title', 'Notes');
      }
      
      const noticeItems = noticeSection.querySelectorAll('p');
      if (noticeItems[0]) {
        noticeItems[0].textContent = this.t('notices.notice1', 'Each music selection button has a duration limit indicated below it. If the uploaded music exceeds the limit, it will be forcibly stopped by the game');
      }
      if (noticeItems[1]) {
        noticeItems[1].textContent = this.t('notices.notice2', 'Some browsers will add .zip to the end of the file name. If this happens, you need to remove it manually');
      }
      if (noticeItems[2]) {
        noticeItems[2].textContent = this.t('notices.slow_conversion', '内置的音频格式转换工具会比较慢');
      }
    }
    
    // 更新转换工具部分
    const toolsSection = document.getElementById('convert-tools');
    if (toolsSection) {
      const toolsTitle = toolsSection.querySelector('h3');
      if (toolsTitle) {
        toolsTitle.textContent = this.t('tools.title', 'Format Conversion Tools');
      }
      
      const toolsDesc = toolsSection.querySelector('p');
      if (toolsDesc) {
        toolsDesc.textContent = this.t('tools.description', 'If you want to upload a file that is not in .ogg format, the following online conversion tools are recommended:');
      }
    }
    
    // 更新背景图声明
    const backgroundNotice = document.querySelector('.background-notice p');
    if (backgroundNotice) {
      backgroundNotice.textContent = this.t('background.notice', 'Background image source: Internet. If there is any infringement, please visit my personal website to get contact email');
    }
    
    // 更新自动转换开关标签
    const autoConvertLabel = document.getElementById('autoConvertText');
    console.log('autoConvertLabel:', autoConvertLabel);
    if (autoConvertLabel) {
      console.log('Updating autoConvertLabel text');
      autoConvertLabel.textContent = this.t('upload.auto_convert', 'Enable automatic format conversion');
    }
    
    // 更新音频处理开关标签
    const audioProcessingLabel = document.getElementById('audioConversionText');
    console.log('audioProcessingLabel:', audioProcessingLabel);
    if (audioProcessingLabel) {
      console.log('Updating audioProcessingLabel text');
      audioProcessingLabel.textContent = this.t('upload.audio_conversion', 'Enable audio format conversion');
    }
    
    // 更新音频时长检查开关标签
    const durationCheckLabel = document.getElementById('durationCheckText');
    console.log('durationCheckLabel:', durationCheckLabel);
    if (durationCheckLabel) {
      console.log('Updating durationCheckLabel text');
      durationCheckLabel.textContent = this.t('upload.duration_check', 'Enable audio duration check');
    }
    
    // 更新物品展示图像素修改文本
    const imageSizeLabel = document.getElementById('imageSizeText');
    console.log('imageSizeLabel:', imageSizeLabel);
    if (imageSizeLabel) {
      console.log('Updating imageSizeLabel text');
      imageSizeLabel.textContent = this.t('upload.image_size_modify', '启用物品展示图像素修改');
    }
    
    // 更新像素输入框占位符
    const imageSizeInput = document.getElementById('imageSizeInput');
    console.log('imageSizeInput:', imageSizeInput);
    if (imageSizeInput) {
      console.log('Updating imageSizeInput placeholder');
      imageSizeInput.placeholder = this.t('upload.pixels', 'Pixels');
    }
    
    // 更新像素文本
    const pixelsTextElements = document.querySelectorAll('.audio-processing-option span');
    pixelsTextElements.forEach(element => {
      if (element.textContent === '像素' || element.textContent === 'Pixels' || element.textContent === 'ピクセル') {
        element.textContent = this.t('upload.pixels', 'Pixels');
      }
    });
    
    // 更新使用第一个上传的物品展示图作为音乐包图标文本
    const useFirstItemImageAsIconText = document.getElementById('useFirstItemImageAsIconText');
    if (useFirstItemImageAsIconText) {
      useFirstItemImageAsIconText.textContent = this.t('upload.use_first_item_image_as_icon', '使用第一个上传的物品展示图作为音乐包图标');
    }
    
    // 更新播放指令生成部分
    const commandSection = document.querySelector('.command-section');
    if (commandSection) {
      // 更新标题
      const commandTitle = commandSection.querySelector('h3');
      if (commandTitle) {
        commandTitle.textContent = this.t('command.title', '播放指令生成');
      }
      
      // 更新单选按钮标签
      const playRadioLabel = commandSection.querySelector('label:nth-child(1)');
      if (playRadioLabel) {
        playRadioLabel.innerHTML = `<input type="radio" name="commandType" value="play" checked> ${this.t('command.play', '播放指令')}`;
      }
      
      const stopRadioLabel = commandSection.querySelector('label:nth-child(2)');
      if (stopRadioLabel) {
        stopRadioLabel.innerHTML = `<input type="radio" name="commandType" value="stop"> ${this.t('command.stop', '停止播放指令')}`;
      }
      
      // 更新文本域占位符
      const commandOutput = document.getElementById('commandOutput');
      if (commandOutput) {
        commandOutput.placeholder = this.t('command.placeholder', '指令将显示在这里...');
      }
      
      // 更新按钮文本
      const generateBtn = document.getElementById('generateCommandsBtn');
      if (generateBtn) {
        generateBtn.textContent = this.t('command.generate', '生成指令');
      }
      
      const copyBtn = document.getElementById('copyCommandsBtn');
      if (copyBtn) {
        copyBtn.textContent = this.t('command.copy', '复制指令');
      }
    }
    
    // 更新删除按钮文本
    const deleteBtns = document.querySelectorAll('.delete-btn');
    deleteBtns.forEach(btn => {
      btn.textContent = this.t('upload.delete', 'Delete');
    });
    
    // 更新删除确认模态框文本
    const deleteModal = document.getElementById('deleteModal');
    if (deleteModal) {
      const deleteMessage = document.getElementById('deleteConfirmMessage');
      if (deleteMessage) {
        deleteMessage.textContent = this.t('modal.delete.confirm_message', '确定要删除此文件吗？');
      }
      const deleteNote = document.getElementById('deleteNote');
      if (deleteNote) {
        deleteNote.textContent = this.t('modal.delete.note', '此操作不会删除本地任何文件');
      }
    }
    
    // 更新编辑按钮文本
    const editBtns = document.querySelectorAll('.edit-btn');
    editBtns.forEach(btn => {
      btn.textContent = this.t('upload.edit', 'Edit');
    });
    
    // 更新音频转换弹窗
    const conversionModal = document.getElementById('conversionModal');
    if (conversionModal) {
      // 更新标题
      const conversionTitle = conversionModal.querySelector('h3');
      if (conversionTitle) {
        conversionTitle.textContent = this.t('modal.conversion.title', 'Audio Conversion');
      }
      
      // 更新取消按钮
      const cancelBtn = document.getElementById('cancelConversionBtn');
      if (cancelBtn) {
        cancelBtn.textContent = this.t('modal.conversion.cancel', 'Cancel Conversion');
      }
    }
    
    // 更新状态消息
    const status = document.getElementById('status');
    if (status && status.classList.contains('success')) {
      // 如果状态元素存在且显示的是成功消息，则更新它
      status.textContent = this.t('upload.pack_success', '打包成功！');
    }
    
    // 更新裁剪模态框文本
    const cropModalTitle = document.getElementById('cropModalTitle');
    if (cropModalTitle) {
      cropModalTitle.textContent = this.t('modal.crop.title', 'Crop Image');
    }
    const cancelCropBtn = document.getElementById('cancelCropBtn');
    if (cancelCropBtn) {
      cancelCropBtn.textContent = this.t('modal.cancel', 'Cancel');
    }
    const confirmCropBtn = document.getElementById('confirmCropBtn');
    if (confirmCropBtn) {
      confirmCropBtn.textContent = this.t('modal.crop.confirm', 'Confirm Crop');
    }
    
    // 更新FFmpeg状态文本
    const ffmpegStatusText = document.getElementById('ffmpegStatusText');
    if (ffmpegStatusText) {
      // 根据当前状态更新文本
      const statusDot = document.getElementById('ffmpegStatusDot');
      if (statusDot) {
        if (statusDot.classList.contains('ready')) {
          ffmpegStatusText.textContent = this.t('ffmpeg.ready', 'FFmpeg已就绪');
        } else if (statusDot.classList.contains('error')) {
          ffmpegStatusText.textContent = this.t('ffmpeg.not_loaded', 'FFmpeg未加载');
        } else if (statusDot.classList.contains('checking')) {
          ffmpegStatusText.textContent = this.t('ffmpeg.loading', 'FFmpeg加载中...');
        }
      }
    }
    
    // 更新FFmpeg下载弹窗
      const ffmpegDownloadModal = document.getElementById('ffmpegDownloadModal');
      if (ffmpegDownloadModal) {
        const h3 = ffmpegDownloadModal.querySelector('h3');
        if (h3) {
          h3.textContent = this.t('modal.ffmpeg.load_ffmpeg', '加载FFmpeg');
        }
        const p = ffmpegDownloadModal.querySelector('p');
        if (p) {
          p.textContent = this.t('modal.ffmpeg.downloading', '正在下载FFmpeg核心文件，请稍候...');
        }
      }
      
      // 更新更换下载源按钮文本
      const changeSourceBtn = document.getElementById('changeFfmpegSourceBtn');
      if (changeSourceBtn) {
        changeSourceBtn.textContent = this.t('ffmpeg.change_source', '更换下载源');
      }
    
    // 更新FFmpeg下载源选择弹窗（MDUI Dialog）
    const cdnDialog = document.querySelector('mdui-dialog.wide-dialog');
    if (cdnDialog && cdnDialog.open) {
      // 更新标题与副标题
      cdnDialog.headline = this.t('ffmpeg.select_source', '选择FFmpeg下载源');
      cdnDialog.description = this.t('ffmpeg.detecting_latency', '正在检测各下载源的延迟，请稍候...');

      // 更新刷新提示
      const reloadNote = cdnDialog.querySelector('.dialog-reload-note');
      if (reloadNote) {
        reloadNote.textContent = this.t('ffmpeg.cdn.reload_note', '只有刷新页面后才会真正的更换下载源');
      }

      // 更新必需说明
      const requiredNote = cdnDialog.querySelector('.ffmpeg-required-note');
      if (requiredNote) {
        requiredNote.textContent = this.t('ffmpeg.required_note', '转换音频格式必须的东西，如果不下载将无法转换音频格式');
      }

      // 更新按钮文本
      const selectFastestBtn = cdnDialog.querySelector('#cdnAutoSelectBtn');
      if (selectFastestBtn) {
        selectFastestBtn.textContent = this.t('ffmpeg.select_fastest', '选择最快源');
      }
      const cancelCdnBtn = cdnDialog.querySelector('#cdnCancelBtn');
      if (cancelCdnBtn) {
        cancelCdnBtn.textContent = this.t('modal.cancel', '取消');
      }

      // 更新表格内容
      const cdnTable = cdnDialog.querySelector('table');
      if (cdnTable) {
        // 更新表头
        const thElements = cdnTable.querySelectorAll('th');
        if (thElements.length >= 4) {
          thElements[0].textContent = this.t('ffmpeg.cdn.download_source', '下载源');
          thElements[1].textContent = this.t('ffmpeg.cdn.latency', '延迟');
          thElements[2].textContent = this.t('ffmpeg.cdn.status', '状态');
          thElements[3].textContent = this.t('ffmpeg.cdn.action', '操作');
        }

        // 更新选择按钮
        const selectButtons = cdnTable.querySelectorAll('.cdn-select-btn');
        selectButtons.forEach(btn => {
          btn.textContent = this.t('ffmpeg.cdn.select', '选择');
        });
      }
    }
    
    // 更新上传资源包区域文本
    const resourcePackTitle = document.querySelector('.upload-resource-pack-section h3');
    const resourcePackBtnText = document.getElementById('resourcePackBtnText');
    const resourcePackNote = document.getElementById('resourcePackNote');
    
    if (resourcePackTitle) {
      resourcePackTitle.textContent = this.t('upload.resource_pack_title', '上传资源包');
    }
    if (resourcePackBtnText) {
      resourcePackBtnText.textContent = this.t('upload.select_resource_pack', '选择资源包');
    }
    if (resourcePackNote) {
      resourcePackNote.textContent = this.t('upload.resource_pack_note', '仅适用于之前在此工具生成的资源包');
    }
    
    // 更新批量上传区域文本
    const batchUploadTitle = document.getElementById('batchUploadTitle');
    const batchImageTitle = document.getElementById('batchImageTitle');
    const batchAudioTitle = document.getElementById('batchAudioTitle');
    const batchImageBtnText = document.getElementById('batchImageBtnText');
    const batchAudioBtnText = document.getElementById('batchAudioBtnText');
    
    if (batchUploadTitle) {
      batchUploadTitle.textContent = this.t('batch_upload.title', '批量上传');
    }
    if (batchImageTitle) {
      batchImageTitle.textContent = this.t('batch_upload.image_title', '批量上传物品展示图');
    }
    if (batchAudioTitle) {
      batchAudioTitle.textContent = this.t('batch_upload.audio_title', '批量上传音频');
    }
    if (batchImageBtnText) {
      batchImageBtnText.textContent = this.t('batch_upload.select_images', '选择多张图片');
    }
    if (batchAudioBtnText) {
      batchAudioBtnText.textContent = this.t('batch_upload.select_audios', '选择多个音频');
    }
    
    // 更新一键选择标题和按钮
    const selectAllTitle = document.getElementById('selectAllTitle');
    const selectAllImagesBtn = document.getElementById('selectAllImagesBtn');
    const selectAllAudiosBtn = document.getElementById('selectAllAudiosBtn');
    
    if (selectAllTitle) {
      selectAllTitle.textContent = this.t('batch_upload.select_all', '一键选择');
    }
    if (selectAllImagesBtn) {
      selectAllImagesBtn.textContent = this.t('batch_upload.select_all_images', '一键选择所有图片到目标位置');
    }
    if (selectAllAudiosBtn) {
      selectAllAudiosBtn.textContent = this.t('batch_upload.select_all_audios', '一键选择所有音乐到目标位置');
    }
    
    // 更新单个音乐上传和上传唱片音乐标题
    const singleUploadTitle = document.getElementById('singleUploadTitle');
    const discUploadTitle = document.getElementById('discUploadTitle');
    const backgroundMusicUploadTitle = document.getElementById('backgroundMusicUploadTitle');
    const musicPackInfoTitle = document.getElementById('musicPackInfoTitle');
    
    if (singleUploadTitle) {
      singleUploadTitle.textContent = this.t('upload.single_upload', '单个音乐上传');
    }
    if (discUploadTitle) {
      discUploadTitle.textContent = this.t('upload.disc_upload', '上传唱片音乐');
    }
    if (musicPackInfoTitle) {
      musicPackInfoTitle.textContent = this.t('upload.music_pack_info', '音乐包信息');
    }
    
    // 更新语言栏标签和下拉选择框
    this.syncLanguageSelector(this.currentLang);
    
    // 更新超过时长警告文本
    const durationExceededWarnings = document.querySelectorAll('.duration-exceeded-warning');
    durationExceededWarnings.forEach(warning => {
      warning.textContent = this.t('errors.duration_exceeded_label', '（超过限制时长）');
    });
    
    // 更新批量上传区域的下拉选择栏
    const batchUploadSelects = document.querySelectorAll('#batchImageList select, #batchAudioList select');
    batchUploadSelects.forEach(select => {
      // 更新"暂时不选"选项
      const defaultOption = select.querySelector('option[value="none"]');
      if (defaultOption) {
        defaultOption.textContent = this.t('batch_upload.no_selection', '暂时不选');
      }
      
      // 更新图片上传的"物品展示图"选项
      if (select.closest('#batchImageList')) {
        const imageOptions = select.querySelectorAll('option:not([value="none"])');
        imageOptions.forEach(option => {
          const text = option.textContent;
          // 移除所有语言的"[已选择]"标记和"物品展示图"文本
          // 保留基础文件名（如 "11.ogg"、"13.ogg" 等）
          const baseName = text.split(' ')[0].replace(/\s*\[已选择\]$|\s*\[Selected\]$/i, '').trim();
          option.textContent = `${baseName} ${this.t('batch_upload.item_image', '物品展示图')}`;
        });
      }
      
      // 更新音频上传的选项
      if (select.closest('#batchAudioList')) {
        // 更新"唱片音乐"禁用选项
        const discMusicOption = select.querySelector('option[value="disc_music"]');
        if (discMusicOption) {
          discMusicOption.textContent = this.t('upload.disc_upload', '唱片音乐');
        }
        
        // 更新音频选项（唱片音乐）
        const audioOptions = select.querySelectorAll('option:not([value="none"]):not([value="disc_music"])');
        audioOptions.forEach(option => {
          const text = option.textContent;
          
          // 移除所有语言的"[已选择]"标记
          let cleanText = text.replace(/\s*\[已选择\]$|\s*\[Selected\]$/i, '').trim();
          
          // 检查是否是唱片音乐选项（包含时长限制）
            const match = cleanText.match(/^(.+?)\s*\((最多|max).*?\)$/);
            if (match) {
              const baseName = match[1].trim();
              const duration = cleanText.match(/\((最多|max)(.+?)\)/)[2].trim();
              option.textContent = `${baseName} (${this.t('batch_upload.max_duration', '最多')}${duration})`;
            } else if (option.getAttribute('data-input-id')) {
              // 检查是否是唱片音乐选项（使用data-input-id属性）
              const inputId = option.getAttribute('data-input-id');
              const limit = window.audioDurationLimits ? window.audioDurationLimits[inputId] : null;
              if (limit) {
                const baseName = option.value;
                const formattedDuration = window.formatDuration ? window.formatDuration(limit) : `${Math.floor(limit / 60)}:${(limit % 60).toString().padStart(2, '0')}`;
                option.textContent = `${baseName} (${this.t('batch_upload.max_duration', '最多')}${formattedDuration})`;
              }
            }
          

        });
      }
    });
    
    // 语言切换后，更新批量上传选项的"[已选择]"标记
    if (window.updateBatchUploadOptions) {
      window.updateBatchUploadOptions();
    }
    
    // 更新批量上传区域的确认按钮
    const batchConfirmButtons = document.querySelectorAll('#batchImageList .btn:not(.delete-btn), #batchAudioList .btn:not(.delete-btn)');
    batchConfirmButtons.forEach(button => {
      // 只更新确认按钮，不更新删除按钮
      if (!button.classList.contains('delete-btn')) {
        button.textContent = this.t('modal.confirm', '确认');
      }
    });

  }
};

// ---- 与同域名其它工具共享语言记录 ----
// 统一使用 mcnekoLanguage，Path=/ 且不写 Domain：同一主机下所有路径和端口都能读取。
const LANGUAGE_COOKIE = 'mcnekoLanguage';
const LANGUAGE_COOKIE_SECONDS = 60 * 60 * 24 * 365;
// 兼容各工具历史语言 Cookie，命中后提升为共享记录
const LEGACY_LANGUAGE_COOKIES = ['wallpaperLanguage', 'achievementLanguage', 'langKeyLanguage', 'skinpackLanguage'];
// 借 localStorage 的 storage 事件广播给同源其它标签页
const LANGUAGE_SYNC_KEY = 'mcnekoLanguageSync';
// 本工具旧版本 localStorage.language 使用的语言代码
const LEGACY_LANGUAGE_CODES = {
  zh_CN: 'zh_hans', zh_TW: 'zh_hant', en_US: 'en_us', ja_JP: 'ja', ko_KR: 'ko', ru_RU: 'ru', id_ID: 'id'
};
// 已应用到页面的共享语言，用于判断是否需要跟随其它标签页
let appliedLanguageBaseline = '';

function readCookie(name) {
  try {
    const part = document.cookie.split('; ').find(item => item.startsWith(`${name}=`));
    return part ? decodeURIComponent(part.slice(name.length + 1)) : '';
  } catch (error) {
    return '';
  }
}

// 只读取共享记录，不在读取时写入
function readSharedLanguage() {
  const shared = readCookie(LANGUAGE_COOKIE);
  if (isLanguage(shared)) return { code: shared, legacy: '' };
  for (const name of LEGACY_LANGUAGE_COOKIES) {
    const code = readCookie(name);
    if (isLanguage(code)) return { code: code, legacy: name };
  }
  return { code: '', legacy: '' };
}

function readLegacyLocalLanguage() {
  try {
    const code = localStorage.getItem('language');
    if (!code) return '';
    return isLanguage(code) ? code : (LEGACY_LANGUAGE_CODES[code] || '');
  } catch (error) {
    return '';
  }
}

// 手动切换或迁移历史记录时才写入共享记录，并广播给同源其它标签页
function saveLanguageCookie(code) {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  try {
    document.cookie = `${LANGUAGE_COOKIE}=${encodeURIComponent(code)}; Max-Age=${LANGUAGE_COOKIE_SECONDS}; Path=/; SameSite=Lax${secure}`;
    localStorage.setItem(LANGUAGE_SYNC_KEY, `${code}:${Date.now()}`);
    localStorage.setItem('language', code);
  } catch (error) {
    console.error('Error saving language:', error);
  }
  appliedLanguageBaseline = code;
}

// 跟随其它标签页/工具的切换：只刷新本页，不再写 Cookie 或广播，避免来回弹
function watchSharedLanguage(apply) {
  const follow = code => {
    if (!isLanguage(code)) return;
    if (code === i18n.currentLang) {
      appliedLanguageBaseline = code;
      return;
    }
    Promise.resolve(apply(code)).then(applied => {
      if (applied) appliedLanguageBaseline = code;
    }).catch(function() {});
  };
  window.addEventListener('storage', function(event) {
    if (event.key === LANGUAGE_SYNC_KEY && event.newValue) {
      follow(String(event.newValue).split(':')[0]);
    }
  });
  // Cookie 没有变更事件，页面重新可见/获焦时重读兜底（跨端口也能同步）
  const recheck = function() {
    const shared = readSharedLanguage();
    if (shared.code && shared.code !== appliedLanguageBaseline) {
      follow(shared.code);
    }
  };
  document.addEventListener('visibilitychange', function() {
    if (!document.hidden) recheck();
  });
  window.addEventListener('focus', recheck);
}

// 地址栏 ?lang= 直接指定界面语言：优先于共享记录和浏览器语言，只接受已支持的语言代码
function languageFromURL(search) {
  try {
    const value = new URLSearchParams(search).get('lang');
    const code = value ? value.trim().toLowerCase() : '';
    return isLanguage(code) ? code : '';
  } catch (error) {
    return '';
  }
}

// 把当前语言写回地址栏 ?lang=，保留其它参数与锚点
function syncLanguageParam(code) {
  try {
    const url = new URL(location.href);
    if (url.searchParams.get('lang') === code) return;
    url.searchParams.set('lang', code);
    history.replaceState(history.state, '', url);
  } catch (error) {}
}

// 按浏览器语言列表匹配，识别不了时使用英语
function matchLanguage(tags) {
  for (const tag of tags || []) {
    const parts = String(tag).toLowerCase().split('-').filter(Boolean);
    const languageTag = parts[0];
    const rest = parts.slice(1);
    if (languageTag === 'yue' || (languageTag === 'zh' && rest.indexOf('yue') !== -1)) return 'yue';
    if (languageTag === 'zh' && rest.indexOf('meme') !== -1) return 'zh_meme';
    if (languageTag === 'ja') return 'ja';
    if (languageTag === 'ko') return 'ko';
    if (languageTag === 'en') return 'en_us';
    if (languageTag === 'ru') return 'ru';
    if (languageTag === 'de') return 'de';
    if (languageTag === 'id' || languageTag === 'in') return 'id';
    if (languageTag === 'zh') {
      return rest.indexOf('hant') !== -1 || rest.some(function(part) {
        return ['tw', 'hk', 'mo'].indexOf(part) !== -1;
      }) ? 'zh_hant' : 'zh_hans';
    }
  }
  return 'en_us';
}

function detectSystemLanguage() {
  const languages = navigator.languages && navigator.languages.length
    ? navigator.languages
    : [navigator.language || navigator.userLanguage || ''];
  return matchLanguage(languages);
}

// 初始化i18n
window.addEventListener('DOMContentLoaded', function() {
  // 语言切换：与同域其它工具一致的图标按钮 + 下拉菜单（mdui-dropdown + mdui-menu）
  const langDropdown = document.createElement('mdui-dropdown');
  langDropdown.className = 'language-dropdown';

  // 触发器：圆形图标按钮，悬停提示当前语言
  const langTrigger = document.createElement('mdui-button');
  langTrigger.setAttribute('slot', 'trigger');
  langTrigger.setAttribute('variant', 'text');
  langTrigger.setAttribute('icon-only', '');
  const initialHint = i18n.languageHint('zh_hans');
  langTrigger.setAttribute('aria-label', initialHint);

  const langTooltip = document.createElement('mdui-tooltip');
  langTooltip.setAttribute('content', initialHint);
  const langIcon = document.createElement('span');
  langIcon.className = 'material-symbols-outlined';
  langIcon.setAttribute('aria-hidden', 'true');
  langIcon.textContent = 'translate';
  langTooltip.appendChild(langIcon);
  langTrigger.appendChild(langTooltip);

  // 下拉菜单：单选态菜单，语言清单与同域名其它工具保持一致
  const langMenu = document.createElement('mdui-menu');
  langMenu.className = 'language-menu';
  langMenu.setAttribute('selects', 'single');
  LANGUAGE_CODES.forEach(function(code) {
    const item = document.createElement('mdui-menu-item');
    item.setAttribute('value', code);
    item.textContent = LANGUAGE_LABELS[code];
    langMenu.appendChild(item);
  });

  // 菜单项选中后派发 change；菜单项内部焦点元素会拦截 click，所以监听菜单而不是逐项
  langMenu.addEventListener('change', function() {
    const code = langMenu.value;
    if (!code || code === i18n.currentLang) return;
    i18n.changeLang(code);
  });

  langDropdown.appendChild(langTrigger);
  langDropdown.appendChild(langMenu);

  // 优先放进 MDUI 顶栏右侧；没有顶栏时退回标题下方
  const topbarActions = document.querySelector('.topbar-actions');
  const container = document.querySelector('.container');
  const h1 = document.querySelector('h1');
  if (topbarActions) {
    topbarActions.appendChild(langDropdown);
  } else if (container && h1) {
    container.insertBefore(langDropdown, h1.nextSibling);
  }
  
  // 地址栏 ?lang= → 共享记录 → 历史 Cookie → 旧 localStorage → 浏览器语言
  const urlLanguage = languageFromURL(location.search);
  const shared = readSharedLanguage();
  const legacyLocal = (urlLanguage || shared.code) ? '' : readLegacyLocalLanguage();
  const initial = urlLanguage || shared.code || legacyLocal || detectSystemLanguage();
  appliedLanguageBaseline = shared.code;
  
  i18n.init(initial).then(function(applied) {
    i18n.syncLanguageSelector(applied);
    // 首次成功加载后，把历史记录或旧本地记录提升为共享记录（地址栏已明确指定的不覆盖共享记录）
    if (applied === initial && !urlLanguage && (shared.legacy || legacyLocal)) {
      saveLanguageCookie(applied);
    }
    watchSharedLanguage(function(code) {
      return i18n.loadLangData(code).then(function(applied) {
        if (applied) i18n.syncLanguageSelector(code);
        return applied;
      });
    });
  });
});