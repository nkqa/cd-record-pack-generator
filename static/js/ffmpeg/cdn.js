import { FFMPEG_CORE_CACHE_NAME, FFMPEG_PREFERRED_CDN_KEY, FFMPEG_CDN_BASES } from '../core/config.js';
import { ffmpegService, loadFfmpegIfNeeded, showFfmpegDownloadModal } from './service.js';
import { showErrorModal } from '../ui/dialogs.js';
import { createMduiDialog, addDialogAction, openMduiDialog, closeMduiDialog } from '../ui/modal.js';


// 检测CDN延迟（使用HTTPS连接测试，模拟tcping:443）
export async function testCdnLatency(cdnUrl) {
  try {
    // 确保使用HTTPS协议
    const secureUrl = cdnUrl.startsWith('https://') ? cdnUrl : cdnUrl.replace('http://', 'https://');
    
    console.log(`Testing latency for ${secureUrl} (port 443)`);
    const startTime = performance.now();
    
    // 先测试ffmpeg-core.js文件
    const jsResponse = await fetch(`${secureUrl}/ffmpeg-core.js`, {
      method: 'HEAD',
      cache: 'no-cache',
      // 超时设置
      signal: AbortSignal.timeout(3000)
    });
    
    if (!jsResponse.ok) {
      console.log(`Failed to connect to ${secureUrl} (ffmpeg-core.js): ${jsResponse.status}`);
      return {
        cdn: cdnUrl,
        latency: Infinity,
        ok: false
      };
    }
    
    // 再测试ffmpeg-core.wasm文件
    const wasmResponse = await fetch(`${secureUrl}/ffmpeg-core.wasm`, {
      method: 'HEAD',
      cache: 'no-cache',
      // 超时设置
      signal: AbortSignal.timeout(3000)
    });
    
    if (wasmResponse.ok) {
      const endTime = performance.now();
      const latency = endTime - startTime;
      console.log(`Latency for ${secureUrl}: ${latency.toFixed(2)}ms`);
      return {
        cdn: cdnUrl,
        latency: latency,
        ok: true
      };
    } else {
      console.log(`Failed to connect to ${secureUrl} (ffmpeg-core.wasm): ${wasmResponse.status}`);
      return {
        cdn: cdnUrl,
        latency: Infinity,
        ok: false
      };
    }
  } catch (error) {
    console.log(`Error testing latency for ${cdnUrl}:`, error.message);
    return {
      cdn: cdnUrl,
      latency: Infinity,
      ok: false
    };
  }
}

// 测试所有CDN的延迟
export async function testAllCdnLatencies() {
  const tests = FFMPEG_CDN_BASES.map(testCdnLatency);
  const results = await Promise.all(tests);
  return results
    .sort((a, b) => {
      // 首先按ok状态排序，可用的在前
      if (a.ok !== b.ok) {
        return a.ok ? -1 : 1;
      }
      // 然后按延迟排序
      return a.latency - b.latency;
    });
}

// 检测是否有可用的FFmpeg下载源
export async function hasAvailableFfmpegSource() {
  try {
    const results = await testAllCdnLatencies();
    // 检查是否有至少一个可用的CDN
    return results.some(result => result.ok);
  } catch (error) {
    console.error('检测FFmpeg下载源可用性时出错:', error);
    return false;
  }
}

// 更新音频格式转换开关状态
export async function updateAudioProcessingToggleState() {
  console.log('开始更新音频格式转换开关状态');
  const audioProcessingToggle = document.getElementById('audioProcessingToggle');
  if (!audioProcessingToggle) return;
  
  const hasAvailableSource = await hasAvailableFfmpegSource();
  console.log('页面加载时FFmpeg下载源可用性检查结果:', hasAvailableSource);
  
  if (hasAvailableSource) {
    // 有可用的下载源，开启开关
    console.log('有可用的FFmpeg下载源，开启开关');
    audioProcessingToggle.checked = true;
  } else {
    // 无可用的下载源，关闭开关
    console.log('无可用的FFmpeg下载源，关闭开关');
    audioProcessingToggle.checked = false;
  }
}

// 显示CDN选择弹窗
export async function showCdnSelectionModal() {
  return new Promise((resolve) => {
    // 创建 MDUI Dialog
    const modal = createMduiDialog({
      headline: i18n.t('modal.ffmpeg.select_source', '选择FFmpeg下载源'),
      description: i18n.t('modal.ffmpeg.detecting_latency', '正在检测各下载源的延迟，请稍候...'),
      className: 'wide-dialog',
      content: `
        <p id="autoSelectCountdown" class="dialog-countdown"></p>
        <div id="cdnTestResults" class="cdn-results"></div>
        <p class="ffmpeg-required-note">${i18n.t('ffmpeg.required_note', '转换音频格式必须的东西，如果不下载将无法转换音频格式')}</p>
      `
    });
    addDialogAction(modal, {
      id: 'cdnAutoSelectBtn',
      label: i18n.t('modal.ffmpeg.select_fastest', '选择最快源'),
      variant: 'filled'
    });
    openMduiDialog(modal);

    // 测试CDN延迟
    const cdnTestResults = document.getElementById('cdnTestResults');
    const autoSelectCountdown = document.getElementById('autoSelectCountdown');
    let testResults = [];
    let autoSelectTimer = null;
    let countdownInterval = null;
    let countdownSeconds = 5;
    
    testAllCdnLatencies().then(results => {
      testResults = results;
      if (cdnTestResults) {
        if (results.length === 0) {
          cdnTestResults.innerHTML = `<p style="color: red;">${i18n.t('ffmpeg.cdn.all_unavailable', '所有下载源都不可用，请检查网络连接')}</p>`;
          // 关闭"启用音频格式转换"开关
          const audioProcessingToggle = document.getElementById('audioProcessingToggle');
          if (audioProcessingToggle) {
              audioProcessingToggle.checked = false;
          }
        } else {
          // 获取当前已选择的CDN
          const currentSelectedCdn = getPreferredCdn();
          let html = '<table style="width: 100%; border-collapse: collapse;">';
          html += `<tr><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.download_source', '下载源')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.latency', '延迟')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.status', '状态')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.action', '操作')}</th></tr>`;
          results.forEach(result => {
            const status = result.ok ? i18n.t('ffmpeg.cdn.available', '可用') : i18n.t('ffmpeg.cdn.unavailable', '不可用');
            const statusColor = result.ok ? '#4CAF50' : '#f44336';
            const latencyText = result.ok ? `${result.latency.toFixed(2)}ms` : 'N/A';
            // 检查是否是当前已选择的CDN
            const isSelected = currentSelectedCdn === result.cdn;
            const buttonText = isSelected ? i18n.t('ffmpeg.cdn.selected', '已选择') : i18n.t('ffmpeg.cdn.select', '选择');
            const buttonDisabled = !result.ok || isSelected;
            const buttonStyle = `padding: 4px 8px; background-color: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer; ${buttonDisabled ? 'opacity: 0.5; cursor: not-allowed;' : ''}`;
            html += `<tr>
              <td style="border: 1px solid #ddd; padding: 8px; word-break: break-all;">${result.cdn}</td>
              <td style="border: 1px solid #ddd; padding: 8px;">${latencyText}</td>
              <td style="border: 1px solid #ddd; padding: 8px; color: ${statusColor};">${status}</td>
              <td style="border: 1px solid #ddd; padding: 8px;">
                <mdui-button class="cdn-select-btn" data-cdn="${result.cdn}" variant="tonal" ${buttonDisabled ? 'disabled' : ''}>${buttonText}</mdui-button>
              </td>
            </tr>`;
          });
          html += '</table>';
          cdnTestResults.innerHTML = html;

          // 添加选择按钮事件监听器
          document.querySelectorAll('.cdn-select-btn').forEach(btn => {
            btn.addEventListener('click', function() {
              if (this.disabled) return;
              // 清除自动选择定时器和倒计时
              if (autoSelectTimer) {
                clearTimeout(autoSelectTimer);
                autoSelectTimer = null;
              }
              if (countdownInterval) {
                clearInterval(countdownInterval);
                countdownInterval = null;
              }
              const cdn = this.getAttribute('data-cdn');
              try {
                localStorage.setItem(FFMPEG_PREFERRED_CDN_KEY, cdn);
                // 更新FFmpegService实例的首选CDN
                ffmpegService.updatePreferredCdn();
              } catch (e) {
                console.error('Failed to save preferred CDN:', e);
              }
              resolve(cdn);
              closeMduiDialog(modal);
              // 弹出下载中窗口
              showFfmpegDownloadModal();
            });
          });
          
          // 开始倒计时
          function startCountdown() {
            countdownSeconds = 5;
            if (autoSelectCountdown) {
              autoSelectCountdown.textContent = i18n.t('ffmpeg.auto_select_countdown', `${countdownSeconds} 秒后，将自动选择最快的源`).replace('{seconds}', countdownSeconds);
            }
            
            countdownInterval = setInterval(function() {
              countdownSeconds--;
              if (autoSelectCountdown) {
                autoSelectCountdown.textContent = i18n.t('ffmpeg.auto_select_countdown', `${countdownSeconds} 秒后，将自动选择最快的源`).replace('{seconds}', countdownSeconds);
              }
              if (countdownSeconds <= 0) {
                clearInterval(countdownInterval);
                countdownInterval = null;
              }
            }, 1000);
          }
          
          // 开始倒计时
          startCountdown();
          
          // 添加5秒自动选择定时器
          autoSelectTimer = setTimeout(function() {
            // 清除倒计时
            if (countdownInterval) {
              clearInterval(countdownInterval);
              countdownInterval = null;
            }
            // 过滤出可用的CDN
            const availableCdn = testResults.filter(result => result.ok);
            if (availableCdn.length > 0) {
              const fastestCdn = availableCdn[0].cdn;
              try {
                localStorage.setItem(FFMPEG_PREFERRED_CDN_KEY, fastestCdn);
                // 更新FFmpegService实例的首选CDN
                ffmpegService.updatePreferredCdn();
              } catch (e) {
                console.error('Failed to save preferred CDN:', e);
              }
              resolve(fastestCdn);
              closeMduiDialog(modal);
              // 弹出下载中窗口
              showFfmpegDownloadModal();
            }
          }, 5000);
        }
      }
    });

    // 自动选择按钮
    const cdnAutoSelectBtn = document.getElementById('cdnAutoSelectBtn');
    if (cdnAutoSelectBtn) {
      cdnAutoSelectBtn.addEventListener('click', function() {
        // 清除自动选择定时器和倒计时
        if (autoSelectTimer) {
          clearTimeout(autoSelectTimer);
          autoSelectTimer = null;
        }
        if (countdownInterval) {
          clearInterval(countdownInterval);
          countdownInterval = null;
        }
        // 使用之前已经测试过的结果，而不是重新测试
        if (testResults.length > 0) {
          // 过滤出可用的CDN
          const availableCdn = testResults.filter(result => result.ok);
          if (availableCdn.length > 0) {
            const fastestCdn = availableCdn[0].cdn;
            try {
              localStorage.setItem(FFMPEG_PREFERRED_CDN_KEY, fastestCdn);
              // 更新FFmpegService实例的首选CDN
              ffmpegService.updatePreferredCdn();
            } catch (e) {
              console.error('Failed to save preferred CDN:', e);
            }
            resolve(fastestCdn);
            closeMduiDialog(modal);
            // 弹出下载中窗口
            showFfmpegDownloadModal();
          } else {
            // 当没有可用CDN时，不显示手动选择提示，因为所有选择按钮都是禁用的
            // 保持显示"所有下载源都不可用，请检查网络连接"的提示
          }
        } else {
          if (cdnTestResults) {
            cdnTestResults.innerHTML += `<p style="color: red;">${i18n.t('ffmpeg.cdn.test_not_ready', '测试结果尚未就绪，请稍后再试')}</p>`;
          }
        }
      });
    }
  });
}

// 获取首选CDN
export function getPreferredCdn() {
  try {
    const preferredCdn = localStorage.getItem(FFMPEG_PREFERRED_CDN_KEY);
    if (preferredCdn && FFMPEG_CDN_BASES.includes(preferredCdn)) {
      return preferredCdn;
    }
  } catch (e) {
    console.error('Failed to get preferred CDN:', e);
  }
  return null;
}

export function changeFfmpegSource() {
    // 显示带有取消按钮的CDN选择弹窗
    showCdnSelectionModalWithCancel()
        .then(selectedCdn => {
            if (selectedCdn) {
                // 用户选择了一个CDN
                console.log('User selected CDN:', selectedCdn);
                // 更新首选CDN
                ffmpegService.preferredCdn = selectedCdn;
                try {
                    localStorage.setItem(FFMPEG_PREFERRED_CDN_KEY, selectedCdn);
                    // 更新FFmpegService实例的首选CDN
                    ffmpegService.updatePreferredCdn();
                } catch (e) {
                    console.error('Failed to save preferred CDN:', e);
                }
                
                // 重新加载FFmpeg
                loadFfmpegIfNeeded();
            } else {
                // 用户取消了选择
                console.log('User cancelled CDN selection');
            }
        })
        .catch(error => {
            console.error('Error in changeFfmpegSource:', error);
        });
}

// 显示带有取消按钮的CDN选择弹窗
export async function showCdnSelectionModalWithCancel() {
    return new Promise((resolve) => {
        // 创建 MDUI Dialog
        const modal = createMduiDialog({
            headline: i18n.t('modal.ffmpeg.select_source', '选择FFmpeg下载源'),
            description: i18n.t('modal.ffmpeg.detecting_latency', '正在检测各下载源的延迟，请稍候...'),
            className: 'wide-dialog',
            closeOnOverlayClick: true,
            content: `
                <p class="dialog-reload-note">${i18n.t('ffmpeg.cdn.reload_note', '只有刷新页面后才会真正的更换下载源')}</p>
                <p id="autoSelectCountdown" class="dialog-countdown"></p>
                <div id="cdnTestResults" class="cdn-results"></div>
                <p class="ffmpeg-required-note">${i18n.t('ffmpeg.required_note', '转换音频格式必须的东西，如果不下载将无法转换音频格式')}</p>
            `
        });
        addDialogAction(modal, {
            id: 'cdnCancelBtn',
            label: i18n.t('modal.cancel', '取消'),
            variant: 'text'
        });
        addDialogAction(modal, {
            id: 'cdnAutoSelectBtn',
            label: i18n.t('modal.ffmpeg.select_fastest', '选择最快源'),
            variant: 'filled'
        });
        openMduiDialog(modal);

        // 测试CDN延迟
        const cdnTestResults = document.getElementById('cdnTestResults');
        const autoSelectCountdown = document.getElementById('autoSelectCountdown');
        let testResults = [];
        let autoSelectTimer = null;
        let countdownInterval = null;
        let countdownSeconds = 5;
        
        testAllCdnLatencies().then(results => {
            testResults = results;
            if (cdnTestResults) {
                if (results.length === 0) {
                    cdnTestResults.innerHTML = `<p style="color: red;">${i18n.t('ffmpeg.cdn.all_unavailable', '所有下载源都不可用，请检查网络连接')}</p>`;
                    // 关闭"启用音频格式转换"开关
                    const audioProcessingToggle = document.getElementById('audioProcessingToggle');
                    if (audioProcessingToggle) {
                        audioProcessingToggle.checked = false;
                    }
                    // 禁用选择最快源按钮
                    document.getElementById('cdnAutoSelectBtn').disabled = true;
                    document.getElementById('cdnAutoSelectBtn').style.opacity = '0.5';
                    document.getElementById('cdnAutoSelectBtn').style.cursor = 'not-allowed';
                } else {
                    // 检查是否有可用的CDN
                    const hasAvailableCdn = results.some(result => result.ok);
                    
                    if (!hasAvailableCdn) {
                        cdnTestResults.innerHTML = `<p style="color: red;">${i18n.t('ffmpeg.cdn.all_unavailable', '所有下载源都不可用，请检查网络连接')}</p>`;
                        // 关闭"启用音频格式转换"开关
                        const audioProcessingToggle = document.getElementById('audioProcessingToggle');
                        if (audioProcessingToggle) {
                            audioProcessingToggle.checked = false;
                        }
                        // 禁用选择最快源按钮
                        document.getElementById('cdnAutoSelectBtn').disabled = true;
                        document.getElementById('cdnAutoSelectBtn').style.opacity = '0.5';
                        document.getElementById('cdnAutoSelectBtn').style.cursor = 'not-allowed';
                    } else {
                        // 获取当前已选择的CDN
                        const currentSelectedCdn = getPreferredCdn();
                        let html = '<table style="width: 100%; border-collapse: collapse;">';
                        html += `<tr><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.download_source', '下载源')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.latency', '延迟')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.status', '状态')}</th><th style="border: 1px solid #ddd; padding: 8px; text-align: left;">${i18n.t('ffmpeg.cdn.action', '操作')}</th></tr>`;
                        results.forEach(result => {
                            const status = result.ok ? i18n.t('ffmpeg.cdn.available', '可用') : i18n.t('ffmpeg.cdn.unavailable', '不可用');
                            const statusColor = result.ok ? '#4CAF50' : '#f44336';
                            const latencyText = result.ok ? `${result.latency.toFixed(2)}ms` : 'N/A';
                            // 检查是否是当前已选择的CDN
                            const isSelected = currentSelectedCdn === result.cdn;
                            const buttonText = isSelected ? i18n.t('ffmpeg.cdn.selected', '已选择') : i18n.t('ffmpeg.cdn.select', '选择');
                            const buttonDisabled = !result.ok || isSelected;
                            const buttonStyle = `padding: 4px 8px; background-color: #4CAF50; color: white; border: none; border-radius: 4px; cursor: pointer; ${buttonDisabled ? 'opacity: 0.5; cursor: not-allowed;' : ''}`;
                            html += `<tr>
                                <td style="border: 1px solid #ddd; padding: 8px; word-break: break-all;">${result.cdn}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">${latencyText}</td>
                                <td style="border: 1px solid #ddd; padding: 8px; color: ${statusColor};">${status}</td>
                                <td style="border: 1px solid #ddd; padding: 8px;">
                                    <mdui-button class="cdn-select-btn" data-cdn="${result.cdn}" variant="tonal" ${buttonDisabled ? 'disabled' : ''}>${buttonText}</mdui-button>
                                </td>
                            </tr>`;
                        });
                        html += '</table>';
                        cdnTestResults.innerHTML = html;

                        // 添加选择按钮事件监听器
                        document.querySelectorAll('.cdn-select-btn').forEach(btn => {
                            btn.addEventListener('click', function() {
                                if (this.disabled) return;
                                // 清除自动选择定时器和倒计时
                                if (autoSelectTimer) {
                                    clearTimeout(autoSelectTimer);
                                    autoSelectTimer = null;
                                }
                                if (countdownInterval) {
                                    clearInterval(countdownInterval);
                                    countdownInterval = null;
                                }
                                const cdn = this.getAttribute('data-cdn');
                                resolve(cdn);
                                closeMduiDialog(modal);
                            });
                        });
                    }
                }
            }
        });

        // 添加取消按钮事件监听器
        document.getElementById('cdnCancelBtn').addEventListener('click', function() {
            // 清除自动选择定时器和倒计时
            if (autoSelectTimer) {
                clearTimeout(autoSelectTimer);
                autoSelectTimer = null;
            }
            if (countdownInterval) {
                clearInterval(countdownInterval);
                countdownInterval = null;
            }
            resolve(null);
            closeMduiDialog(modal);
        });

        // 添加选择最快源按钮事件监听器
        document.getElementById('cdnAutoSelectBtn').addEventListener('click', function() {
            // 如果按钮被禁用，直接返回
            if (this.disabled) return;
            
            if (testResults.length > 0) {
                // 找到最快的可用CDN
                const fastestCdn = testResults
                    .filter(result => result.ok)
                    .sort((a, b) => a.latency - b.latency)[0];
                
                if (fastestCdn) {
                    // 清除自动选择定时器和倒计时
                    if (autoSelectTimer) {
                        clearTimeout(autoSelectTimer);
                        autoSelectTimer = null;
                    }
                    if (countdownInterval) {
                        clearInterval(countdownInterval);
                        countdownInterval = null;
                    }
                    resolve(fastestCdn.cdn);
                    closeMduiDialog(modal);
                }
                // 移除错误提示，因为当没有可用CDN时，按钮已经被禁用
            } else {
                showErrorModal(i18n.t('ffmpeg.cdn.test_not_ready', '测试结果尚未就绪，请稍后再试'));
            }
        });

        // 点击遮罩层关闭
        modal.addEventListener('overlay-click', function() {
            // 清除自动选择定时器和倒计时
            if (autoSelectTimer) {
                clearTimeout(autoSelectTimer);
                autoSelectTimer = null;
            }
            if (countdownInterval) {
                clearInterval(countdownInterval);
                countdownInterval = null;
            }
            resolve(null);
            closeMduiDialog(modal);
        });
    });
}

// 当前正在进行的音频转换信息
