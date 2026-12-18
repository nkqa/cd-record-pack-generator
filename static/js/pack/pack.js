import { fileInputs, imageFileInputs, recordNameMap, audioDurationLimits } from '../core/config.js';
import { lastSelectedFiles } from '../core/state.js';
import { getAudioDuration } from '../core/utils.js';
import { showDurationExceededWarning } from '../audio/duration.js';
import { createMduiDialog, openMduiDialog, closeMduiDialog } from '../ui/modal.js';

export function generateCommands() {
    const commandOutput = document.getElementById('commandOutput');
    let playCommands = [];
    let stopCommands = [];
    
    // 遍历所有文件输入
    fileInputs.forEach(inputInfo => {
        const inputId = inputInfo.id;
        const descInput = document.getElementById(`desc_${inputInfo.id.replace('oggFile_', '')}`);
        const descText = descInput ? descInput.value.trim() : '';
        
        // 检查是否有文件上传或者填写了自定义描述
        if (lastSelectedFiles[inputId] || descText) {
            const recordName = recordNameMap[inputId];
            if (recordName) {
                // 生成播放命令
                const playCommand = `/playsound record.${recordName}`;
                playCommands.push(`${inputInfo.targetName} ${descText} ${playCommand}`);
                
                // 生成停止命令
                const stopCommand = `/stopsound record.${recordName}`;
                stopCommands.push(`${inputInfo.targetName} ${descText} ${stopCommand}`);
            }
        }
    });
    
    // 构建完整的命令输出，包含播放和停止命令
    let output = '';
    if (playCommands.length > 0) {
        output += i18n.t('command.play', 'Play Command') + ':\n';
        output += playCommands.join('\n');
        output += '\n\n';
    }
    if (stopCommands.length > 0) {
        output += i18n.t('command.stop', 'Stop Command') + ':\n';
        output += stopCommands.join('\n');
    }
    
    // 默认无输入的情况下，指令生成区域保持空白
    commandOutput.value = output.trim();
}

// 复制指令到剪贴板
export async function copyCommands() {
    const commandOutput = document.getElementById('commandOutput');
    if (!commandOutput) return;
    try {
        await navigator.clipboard.writeText(commandOutput.value);
    } catch (error) {
        // 兼容不支持 Clipboard API 的环境：选中 MDUI 文本框内部的 textarea 后复制
        const innerInput = commandOutput.shadowRoot?.querySelector('textarea');
        if (innerInput) {
            innerInput.select();
            document.execCommand('copy');
        }
    }
    
    // 显示复制成功提示
    const statusElement = document.getElementById('status');
    if (statusElement) {
        statusElement.textContent = i18n.t('command.copied', '指令已复制到剪贴板！');
        statusElement.style.color = '#4CAF50';
        setTimeout(() => {
            statusElement.textContent = '';
        }, 2000);
    }
}

// 为每个文件上传按钮添加事件监听器
export function handleResourcePackUpload(file) {
    // 创建导入窗口（MDUI Dialog）
    const importModal = createMduiDialog({
        id: 'resourcePackImportModal',
        headline: i18n.t('upload.resource_pack_title', '上传资源包'),
        content: `<p>${i18n.t('modal.resource_pack.importing', '正在导入中...')}</p>
            <mdui-linear-progress indeterminate></mdui-linear-progress>`
    });
    openMduiDialog(importModal);
    
    const status = document.getElementById('status');
    status.textContent = '正在解析资源包...';
    status.style.color = '#4CAF50';
    
    // 取消已选择的音乐
    // 清空lastSelectedFiles对象
    Object.keys(lastSelectedFiles).forEach(key => delete lastSelectedFiles[key]);
    // 清空window.lastValidAudioFiles对象
    window.lastValidAudioFiles = {};
    
    // 重置所有音频输入和按钮文本
    fileInputs.forEach(inputInfo => {
        const input = document.getElementById(inputInfo.id);
        const btnText = document.getElementById(inputInfo.btnId);
        const deleteBtn = input ? input.parentElement.querySelector('.delete-btn') : null;
        const descInput = document.getElementById(`desc_${inputInfo.id.replace('oggFile_', '')}`);
        const audioPreview = document.getElementById(`audioPreview_${inputInfo.id.replace('oggFile_', '')}`);
        
        if (input) {
            input.value = '';
        }
        if (btnText) {
            btnText.textContent = i18n.t('upload.select_audio', '选择音频（不上传即为保持原版音乐）');
        }
        if (deleteBtn) {
            deleteBtn.style.display = 'none';
        }
        if (descInput) {
            descInput.value = '';
        }
        if (audioPreview) {
            audioPreview.innerHTML = '';
        }
    });
    

    
    // 重置所有图片输入和按钮文本
    imageFileInputs.forEach(inputInfo => {
        const input = document.getElementById(inputInfo.id);
        const btnText = document.getElementById(inputInfo.btnId);
        const deleteBtn = input ? input.parentElement.querySelector('.delete-btn') : null;
        const imagePreview = document.getElementById(`imagePreview_${inputInfo.id.replace('imageFile_', '')}`);
        
        if (input) {
            input.value = '';
        }
        if (btnText) {
            btnText.textContent = i18n.t('upload.item_image', '选择物品展示图（不上传即为保持原版材质）');
        }
        if (deleteBtn) {
            deleteBtn.style.display = 'none';
        }
        if (imagePreview) {
            imagePreview.innerHTML = '';
        }
    });
    
    // 重置图标输入
    const iconInput = document.getElementById('iconFile');
    const iconBtnText = document.getElementById('iconBtnText');
    const iconPreview = document.getElementById('iconPreview');
    
    if (iconInput) {
        iconInput.value = '';
    }
    if (iconBtnText) {
        iconBtnText.textContent = i18n.t('upload.select_icon', '选择图标');
    }
    if (iconPreview) {
        iconPreview.innerHTML = '';
    }
    
    // 重置批量上传列表
    const batchImageList = document.getElementById('batchImageList');
    const batchAudioList = document.getElementById('batchAudioList');
    
    if (batchImageList) {
        batchImageList.innerHTML = '';
    }
    if (batchAudioList) {
        batchAudioList.innerHTML = '';
    }
    
    JSZip.loadAsync(file)
        .then(function(zip) {
            // 读取manifest.json
            return zip.file('manifest.json').async('text')
                .then(function(manifestContent) {
                    const manifest = JSON.parse(manifestContent);
                    
                    // 读取texts/en_US.lang
                    return Promise.resolve()
                        .then(function() {
                            if (zip.file('texts/en_US.lang')) {
                                return zip.file('texts/en_US.lang').async('text');
                            } else {
                                // 如果没有找到en_US.lang，尝试查找其他语言的lang文件
                                const langFiles = Object.keys(zip.files).filter(filePath => filePath.startsWith('texts/') && filePath.endsWith('.lang'));
                                if (langFiles.length > 0) {
                                    return zip.file(langFiles[0]).async('text');
                                } else {
                                    return '';
                                }
                            }
                        })
                        .then(function(langContent) {
                            const langData = parseLangFile(langContent);
                            
                            // 填充资源包名称
                            const zipNameInput = document.getElementById('zipNameInput');
                            if (zipNameInput) {
                                zipNameInput.value = manifest.header.name || '';
                            }
                            
                            // 填充自定义描述
                            for (const inputInfo of fileInputs) {
                                const descInput = document.getElementById(`desc_${inputInfo.id.replace('oggFile_', '')}`);
                                if (descInput) {
                                    const recordName = recordNameMap[inputInfo.id];
                                    // 尝试两种可能的lang key格式
                                    const langKey1 = `item.record.${recordName}.name`;
                                    const langKey2 = `item.record_${recordName}.desc`;
                                    
                                    if (langData[langKey1]) {
                                        descInput.value = langData[langKey1];
                                    } else if (langData[langKey2]) {
                                        descInput.value = langData[langKey2];
                                    }
                                }
                            }
                            
                            // 处理音频文件
                            const audioPromises = [];
                            
                            // 处理所有音乐文件（包括唱片音乐和背景音乐）
                            for (const inputInfo of fileInputs) {
                                // 尝试多个可能的音频文件路径
                                let possiblePaths = [];
                                const targetName = inputInfo.targetName;
                                
                                // 唱片音乐
                                possiblePaths = [
                                    `sounds/records/${targetName}`,
                                    `sounds/music/game/records/${targetName}`
                                ];
                                
                                let foundPath = null;
                                for (const path of possiblePaths) {
                                    if (zip.file(path)) {
                                        foundPath = path;
                                        break;
                                    }
                                }
                                
                                if (foundPath) {
                                    audioPromises.push(
                                        zip.file(foundPath).async('blob')
                                            .then(function(blob) {
                                                const audioFile = new File([blob], inputInfo.targetName, { type: 'audio/ogg' });
                                                // 添加标记，表明这是从资源包上传的文件，不需要检查时长
                                                audioFile.fromResourcePack = true;
                                                const input = document.getElementById(inputInfo.id);
                                                if (input) {
                                                    const dataTransfer = new DataTransfer();
                                                    dataTransfer.items.add(audioFile);
                                                    input.files = dataTransfer.files;
                                                    
                                                    // 触发change事件
                                                    const event = new Event('change');
                                                    input.dispatchEvent(event);
                                                }
                                                
                                                // 检查音频时长并显示警告（如果超过限制）
                                                getAudioDuration(audioFile).then(duration => {
                                                    const limit = audioDurationLimits[inputInfo.id];
                                                    if (limit && duration > limit) {
                                                        // 直接显示超过时长警告，不显示弹窗
                                                        showDurationExceededWarning(inputInfo.id);
                                                    }
                                                }).catch(error => {
                                                    console.error('音频时长检测失败:', error);
                                                });
                                            })
                                    );
                                }
                            }
                            

                            

                            
                            // 处理图片文件
                            const imagePromises = [];
                            for (const info of imageFileInputs) {
                                const imagePath = `textures/items/${info.targetName}`;
                                if (zip.file(imagePath)) {
                                    imagePromises.push(
                                        zip.file(imagePath).async('blob')
                                            .then(function(blob) {
                                                const imageFile = new File([blob], info.targetName, { type: 'image/png' });
                                                const input = document.getElementById(info.id);
                                                if (input) {
                                                    const dataTransfer = new DataTransfer();
                                                    dataTransfer.items.add(imageFile);
                                                    input.files = dataTransfer.files;
                                                    
                                                    // 触发change事件
                                                    const event = new Event('change');
                                                    input.dispatchEvent(event);
                                                }
                                            })
                                    );
                                }
                            }
                            
                            // 处理图标文件
                            if (zip.file('pack_icon.png')) {
                                zip.file('pack_icon.png').async('blob')
                                    .then(function(blob) {
                                        const iconFile = new File([blob], 'pack_icon.png', { type: 'image/png' });
                                        const input = document.getElementById('iconFile');
                                        if (input) {
                                            const dataTransfer = new DataTransfer();
                                            dataTransfer.items.add(iconFile);
                                            input.files = dataTransfer.files;
                                            
                                            // 触发change事件
                                            const event = new Event('change');
                                            input.dispatchEvent(event);
                                        }
                                    });
                            }
                            
                            // 等待所有文件处理完成
                            return Promise.all([...audioPromises, ...imagePromises]);
                        });
                });
        })
        .then(function() {
            const status = document.getElementById('status');
            status.textContent = i18n.t('modal.resource_pack.import_success', '资源包导入成功！');
            status.style.color = '#4CAF50';
            
            // 移除导入窗口
            const importModal = document.getElementById('resourcePackImportModal');
            if (importModal) {
                closeMduiDialog(importModal);
            }
            
            setTimeout(() => {
                status.textContent = '';
            }, 2000);
        })
        .catch(function(error) {
            console.error('解析资源包失败:', error);
            const status = document.getElementById('status');
            status.textContent = '解析资源包失败，请确保上传的是正确的资源包文件';
            status.style.color = '#f44336';
            
            // 移除导入窗口
            const importModal = document.getElementById('resourcePackImportModal');
            if (importModal) {
                closeMduiDialog(importModal);
            }
            
            setTimeout(() => {
                status.textContent = '';
            }, 2000);
        });
}

// 解析lang文件
function parseLangFile(content) {
    const data = {};
    const lines = content.split('\n');
    
    for (const line of lines) {
        const trimmedLine = line.trim();
        if (trimmedLine && !trimmedLine.startsWith('#')) {
            const parts = trimmedLine.split('=');
            if (parts.length >= 2) {
                const key = parts[0].trim();
                const value = parts.slice(1).join('=').trim();
                data[key] = value;
            }
        }
    }
    
    return data;
}

// 页面加载完成后初始化
