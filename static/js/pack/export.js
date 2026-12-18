import { fileInputs, imageFileInputs } from '../core/config.js';
import { generateUUID } from '../core/utils.js';
import { generateCommands } from './pack.js';
import { showErrorModal } from '../ui/dialogs.js';

const packBtn = document.getElementById('packBtn');
if (packBtn) {
    packBtn.addEventListener('click', async function() {
        const status = document.getElementById('status');
        if (status) {
            status.textContent = '';
            status.className = 'status';
        }
        
        try {
            // 先生成播放指令
            generateCommands();
            
            // 收集所有上传的文件
            const uploadedFiles = [];
            fileInputs.forEach(input => {
                let file = null;
                let targetName = input.targetName;
                
                // 优先使用lastValidAudioFiles中保存的有效文件
                if (window.lastValidAudioFiles[input.id]) {
                    file = window.lastValidAudioFiles[input.id].file;
                    // 使用保存的目标文件名
                    if (window.lastValidAudioFiles[input.id].targetName) {
                        targetName = window.lastValidAudioFiles[input.id].targetName;
                    }
                } else {
                    const fileInput = document.getElementById(input.id);
                    if (fileInput) {
                        file = fileInput.files[0];
                    }
                }
                
                if (file) {
                    uploadedFiles.push({ file, targetName });
                }
            });
            
            // 检查是否至少上传了一个文件
            if (uploadedFiles.length === 0) {
                throw new Error(i18n.t('errors.no_files', '必须上传一个音频文件'));
            }
            
            // 获取音乐包名称
            let packName = '';
            const zipNameInput = document.getElementById('zipNameInput');
            if (zipNameInput) {
                packName = zipNameInput.value.trim();
            }
            
            if (!packName) {
                // 如果未输入音乐包名称，依次检查所有自定义描述输入框
                const descInputs = document.querySelectorAll('[id^="desc_"]');
                for (const descInput of descInputs) {
                    if (descInput && descInput.value.trim()) {
                        packName = descInput.value.trim();
                        break;
                    }
                }
                
                // 如果所有自定义描述输入框都为空，使用第一个上传文件的名称（不含扩展名）
                if (!packName) {
                    if (uploadedFiles.length > 0) {
                        const firstFile = uploadedFiles[0].file;
                        packName = firstFile.name.replace(/\.ogg$/, '');
                    } else {
                        packName = 'music_pack';
                    }
                }
            }
            
            // 创建压缩包
            const zip = new JSZip();
            
            // 添加音频文件到压缩包
            uploadedFiles.forEach(item => {
                const file = item.file;
                const targetName = item.targetName;
                zip.file(`sounds/music/game/records/${targetName}`, file);
            });
            

            
            // 图片像素调整函数
            function resizeImage(imageFile, maxSize) {
                return new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const img = new Image();
                        img.onload = function() {
                            // 计算新的尺寸
                            let newWidth = img.width;
                            let newHeight = img.height;
                            
                            if (newWidth > maxSize || newHeight > maxSize) {
                                // 计算缩放比例
                                const scale = maxSize / Math.max(newWidth, newHeight);
                                newWidth = Math.round(newWidth * scale);
                                newHeight = Math.round(newHeight * scale);
                            }
                            
                            // 创建Canvas
                            const canvas = document.createElement('canvas');
                            canvas.width = newWidth;
                            canvas.height = newHeight;
                            
                            // 绘制图片
                            const ctx = canvas.getContext('2d');
                            ctx.drawImage(img, 0, 0, newWidth, newHeight);
                            
                            canvas.toBlob(function(blob) {
                                const resizedFile = new File([blob], imageFile.name, {
                                    type: 'image/png',
                                    lastModified: Date.now()
                                });
                                resolve(resizedFile);
                            }, 'image/png');
                        };
                        img.src = e.target.result;
                    };
                    reader.readAsDataURL(imageFile);
                });
            }
            
            // 添加图片文件到压缩包
            for (const inputInfo of imageFileInputs) {
                const inputId = inputInfo.id;
                if (window.lastValidImageFiles[inputId]) {
                    const imageFile = window.lastValidImageFiles[inputId].file;
                    const targetName = window.lastValidImageFiles[inputId].targetName;
                    
                    // 检查是否启用像素修改
                    const imageSizeToggle = document.getElementById('imageSizeToggle');
                    const isImageSizeEnabled = imageSizeToggle ? imageSizeToggle.checked : true; // 默认打开
                    const imageSizeInput = document.getElementById('imageSizeInput');
                    const maxSize = isImageSizeEnabled && imageSizeInput ? parseInt(imageSizeInput.value) || 32 : 32;
                    
                    if (isImageSizeEnabled) {
                        // 调整图片像素
                        const resizedFile = await resizeImage(imageFile, maxSize);
                        zip.file(`textures/items/${targetName}`, resizedFile);
                    } else {
                        // 直接使用原始文件，不调整像素
                        zip.file(`textures/items/${targetName}`, imageFile);
                    }
                }
            }
            
            // 添加pack_icon.png（如果有，否则使用默认图标或第一个上传的物品展示图）
            if (window.lastValidIconFile) {
                zip.file('pack_icon.png', window.lastValidIconFile);
            } else {
                // 检查是否启用了使用第一个上传的物品展示图作为图标
                const useFirstItemImageToggle = document.getElementById('useFirstItemImageAsIconToggle');
                const useFirstItemImage = useFirstItemImageToggle ? useFirstItemImageToggle.checked : true;
                
                if (useFirstItemImage) {
                    // 查找第一个上传的物品展示图
                    let firstItemImage = null;
                    const iconKeys = ['11', '13', '5', 'blocks', 'cat', 'creator', 'creator_music_box', 'mall', 'mellohi', 'otherside', 'pigstep_master', 'precipice', 'relic', 'stal', 'strad', 'wait', 'ward', 'chirp', 'far', 'tears', 'lava_chicken'];
                    
                    for (const key of iconKeys) {
                        const imageInputId = `imageFile_${key}`;
                        if (window.lastValidImageFiles[imageInputId]) {
                            firstItemImage = window.lastValidImageFiles[imageInputId].file;
                            break;
                        }
                    }
                    
                    if (firstItemImage) {
                        // 使用第一个上传的物品展示图作为图标，不压缩像素
                        zip.file('pack_icon.png', firstItemImage);
                    } else {
                        // 使用bedrockSrc目录中的默认图标
                        try {
                            // 创建一个请求来获取默认图标
                            const response = await fetch('bedrockSrc/pack_icon.png');
                            if (response.ok) {
                                const blob = await response.blob();
                                zip.file('pack_icon.png', blob);
                            }
                        } catch (error) {
                            console.warn('无法加载默认图标:', error);
                        }
                    }
                } else {
                    // 使用bedrockSrc目录中的默认图标
                    try {
                        // 创建一个请求来获取默认图标
                        const response = await fetch('bedrockSrc/pack_icon.png');
                        if (response.ok) {
                            const blob = await response.blob();
                            zip.file('pack_icon.png', blob);
                        }
                    } catch (error) {
                        console.warn('无法加载默认图标:', error);
                    }
                }
            }
            
            // 添加pack.mcmeta文件
            const packMcmeta = {
                "pack": {
                    "pack_format": 5,
                    "description": packName
                }
            };
            zip.file('pack.mcmeta', JSON.stringify(packMcmeta, null, 2));
            
            // 添加item_texture.json文件
            try {
                const itemTextureResponse = await fetch('bedrockSrc/textures/item_texture.json');
                if (itemTextureResponse.ok) {
                    const itemTextureContent = await itemTextureResponse.text();
                    zip.file('textures/item_texture.json', itemTextureContent);
                }
            } catch (error) {
                console.warn('无法加载item_texture.json:', error);
            }
            
            // 读取并修改bedrockSrc目录中的manifest.json文件
            try {
                const response = await fetch('bedrockSrc/manifest.json');
                if (response.ok) {
                    const manifestJson = await response.json();
                    // 修改name字段
                    manifestJson.header.name = packName;
                    // 保持description字段不变
                    // 生成新的uuid
                    manifestJson.header.uuid = generateUUID();
                    manifestJson.modules[0].uuid = generateUUID();
                    // 添加修改后的manifest.json文件
                    zip.file('manifest.json', JSON.stringify(manifestJson, null, 2));
                } else {
                    // 如果无法加载manifest.json，使用默认模板
                    const headerUUID = generateUUID();
                    const moduleUUID = generateUUID();
                    const manifestJson = {
                        "format_version": 2,
                        "header": {
                            "name": packName,
                            "description": "自定义音乐包",
                            "uuid": headerUUID,
                            "version": [1, 0, 0],
                            "min_engine_version": [1, 19, 0]
                        },
                        "modules": [
                            {
                                "type": "resource_pack",
                                "uuid": moduleUUID,
                                "version": [1, 0, 0]
                            }
                        ]
                    };
                    zip.file('manifest.json', JSON.stringify(manifestJson, null, 2));
                }
            } catch (error) {
                console.warn('无法加载或修改manifest.json:', error);
                // 如果出错，使用默认模板
                const headerUUID = generateUUID();
                const moduleUUID = generateUUID();
                const manifestJson = {
                    "format_version": 2,
                    "header": {
                        "name": packName,
                        "description": "自定义音乐包",
                        "uuid": headerUUID,
                        "version": [1, 0, 0],
                        "min_engine_version": [1, 19, 0]
                    },
                    "modules": [
                        {
                            "type": "resource_pack",
                            "uuid": moduleUUID,
                            "version": [1, 0, 0]
                        }
                    ]
                };
                zip.file('manifest.json', JSON.stringify(manifestJson, null, 2));
            }
            
            // 添加自定义描述
            fileInputs.forEach(input => {
                const descInput = document.getElementById(`desc_${input.id.replace('oggFile_', '')}`);
                if (descInput && descInput.value.trim()) {
                    // 获取对应的音频文件
                    let audioFile = null;
                    if (window.lastValidAudioFiles[input.id]) {
                        audioFile = window.lastValidAudioFiles[input.id].file;
                    } else {
                        const fileInput = document.getElementById(input.id);
                        if (fileInput) {
                            audioFile = fileInput.files[0];
                        }
                    }
                    
                    if (audioFile) {
                        // 添加到description.txt，特殊处理 pigstep_master
                        let recordKey = input.id.replace('oggFile_', '');
                        if (recordKey === 'pigstep_master') {
                            recordKey = 'pigstep';
                        }
                        const descriptionContent = `${recordKey}=${descInput.value.trim()}`;
                        zip.file(`texts/description.txt`, descriptionContent, { append: true });
                    }
                }
            });
            

            
            // 添加多语言支持
            const languages = ['zh_CN', 'zh_TW', 'en_US', 'en_GB', 'ja_JP', 'ko_KR', 'id_ID', 'da_DK', 'de_DE', 'es_ES', 'es_MX', 'fr_CA', 'fr_FR', 'it_IT', 'hu_HU', 'nl_NL', 'nb_NO', 'pl_PL', 'pt_BR', 'pt_PT', 'sk_SK', 'fi_FI', 'sv_SE', 'tr_TR', 'cs_CZ', 'el_GR', 'bg_BG', 'ru_RU', 'uk_UA'];
            
            // 默认值映射
            const defaultValues = {
                '11': 'C418 - 11',
                '13': 'C418 - 13',
                '5': '塞缪尔·阿伯格 - 5',
                'blocks': 'C418 - blocks',
                'cat': 'C418 - cat',
                'creator': '莉娜·雷恩 - 创作者',
                'creator_music_box': '莉娜·雷恩 - 创作者（音乐盒）',
                'mall': 'C418 - mall',
                'mellohi': 'C418 - mellohi',
                'otherside': '莉娜·雷恩 - otherside',
                'pigstep_master': '莉娜·雷恩 - Pigstep',
                'precipice': '亚伦·切罗夫 - 峭壁',
                'relic': '亚伦·切罗夫 - Relic',
                'stal': 'C418 - stal',
                'strad': 'C418 - strad',
                'wait': 'C418 - wait',
                'ward': 'C418 - ward',
                'chirp': 'C418 - chirp',
                'far': 'C418 - far',
                'tears': 'Amos Roddy - 泪水',
                'lava_chicken': 'Hyper Potions - 熔岩鸡'
            };
            
            // 收集用户输入的描述
            const userDescriptions = {};
            Object.keys(defaultValues).forEach(key => {
                const descInput = document.getElementById(`desc_${key}`);
                if (descInput && descInput.value.trim()) {
                    userDescriptions[key] = descInput.value.trim();
                }
            });
            
            languages.forEach(lang => {
                let langContent = '# Audio Discs\n';
                
                // 遍历所有可能的记录
                Object.keys(defaultValues).forEach(key => {
                    // 特殊处理 pigstep_master，使用 pigstep 作为记录名称
                    const recordKey = key === 'pigstep_master' ? 'pigstep' : key;
                    
                    if (userDescriptions[key]) {
                        // 唱片音乐描述
                        langContent += `item.record_${recordKey}.desc=${userDescriptions[key]}\n`;
                    } else {
                        // 用户没有输入描述，添加空行
                        langContent += '\n';
                    }
                });
                
                zip.file(`texts/${lang}.lang`, langContent.trim());
            });
            
            // 添加command.txt文件，内容与播放指令生成输入框相同
            const commandOutput = document.getElementById('commandOutput');
            if (commandOutput && commandOutput.value.trim()) {
                zip.file('command.txt', commandOutput.value.trim());
            }
            
            // 生成压缩包
            const content = await zip.generateAsync({ type: 'blob' });
            
            // 下载压缩包
            saveAs(content, `${packName}.mcpack`);
            
            // 显示成功信息
            if (status) {
                status.textContent = i18n.t('upload.pack_success', '打包成功！');
                status.className = 'status success';
            }
            

        } catch (error) {
            // 显示错误信息
            showErrorModal(error.message);
            console.error('打包失败:', error);
        }
    });
}

// 打开删除确认模态框
