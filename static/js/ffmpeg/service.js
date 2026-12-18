import { FFMPEG_CORE_CACHE_NAME, FFMPEG_PREFERRED_CDN_KEY, FFMPEG_CDN_BASES } from '../core/config.js';
import { getPreferredCdn, showCdnSelectionModal } from './cdn.js';
import { showErrorModal } from '../ui/dialogs.js';
import { createMduiDialog, addDialogAction, openMduiDialog, closeMduiDialog } from '../ui/modal.js';

export class FFmpegService {
  constructor() {
    this.core = null;
    this.loaded = false;
    this.status = "idle";
    this.progress = 0;
    this.loadTask = null;
    this.statusListeners = new Set();
    this.progressListeners = new Set();
    this.preferredCdn = getPreferredCdn();
  }

  // 更新首选CDN
  updatePreferredCdn() {
    this.preferredCdn = getPreferredCdn();
  }

  setStatus(status) {
    this.status = status;
    this.emitStatus(status);
  }

  emitStatus(status) {
    for (const cb of this.statusListeners) cb(status);
  }

  emitProgress(progress) {
    for (const cb of this.progressListeners) cb(progress);
  }

  onStatus(cb) {
    this.statusListeners.add(cb);
    cb(this.status);
    return () => this.statusListeners.delete(cb);
  }

  onProgress(cb, options) {
    this.progressListeners.add(cb);
    if (options?.immediate !== false) cb(this.progress);
    return () => this.progressListeners.delete(cb);
  }

  getSnapshot() {
    return { status: this.status, progress: this.progress, loaded: this.loaded };
  }

  async load() {
    if (this.loaded) {
      console.log('FFmpeg core is already loaded');
      return;
    }
    if (this.loadTask) {
      console.log('FFmpeg core is already being loaded, returning existing task');
      return this.loadTask;
    }

    console.log('Starting FFmpeg core load process');
    this.setStatus("loading");

    this.loadTask = (async () => {
      try {
        // 确定CDN顺序
        const cdnOrder = [];
        if (this.preferredCdn) {
          cdnOrder.push(this.preferredCdn);
          // 添加其他CDN作为备选
          FFMPEG_CDN_BASES.forEach(cdn => {
            if (cdn !== this.preferredCdn) {
              cdnOrder.push(cdn);
            }
          });
        } else {
          // 如果没有首选CDN，使用默认顺序
          cdnOrder.push(...FFMPEG_CDN_BASES);
        }

        console.log('CDN order:', cdnOrder);

        let lastError = null;
        
        // 尝试从每个CDN加载
        for (const cdnUrl of cdnOrder) {
          try {
            console.log(`Attempting to load FFmpeg from ${cdnUrl}`);
            
            // 始终使用CDN URL加载ffmpeg-core.js，不使用缓存
            // 这样可以确保wasm文件也从正确的CDN加载
            const coreUrl = `${cdnUrl}/ffmpeg-core.js`;
            const wasmUrl = `${cdnUrl}/ffmpeg-core.wasm`;
            
            // 动态加载 ffmpeg-core.js
            console.log('Loading ffmpeg-core.js...');
            console.log('Core script URL:', coreUrl);
            
            // 清理之前可能存在的ffmpeg全局变量
            if (window.FFmpegCore) {
              delete window.FFmpegCore;
            }
            if (window.FFmpeg) {
              delete window.FFmpeg;
            }
            if (window.Module) {
              delete window.Module;
            }
            if (window.createFFmpeg) {
              delete window.createFFmpeg;
            }
            if (window.createFFmpegCore) {
              delete window.createFFmpegCore;
            }
            
            // 创建一个脚本元素，使用不同的方式加载
            const coreScript = document.createElement('script');
            coreScript.src = coreUrl;
            coreScript.type = 'text/javascript';
            coreScript.async = false;
            
            await new Promise((resolve, reject) => {
              coreScript.onload = () => {
                console.log('ffmpeg-core.js loaded successfully');
                // 检查是否有全局变量
                console.log('Global variables after load:');
                console.log('window.FFmpegCore:', typeof window.FFmpegCore);
                console.log('window.FFmpeg:', typeof window.FFmpeg);
                console.log('window.Module:', typeof window.Module);
                console.log('window.createFFmpeg:', typeof window.createFFmpeg);
                console.log('window.createFFmpegCore:', typeof window.createFFmpegCore);
                resolve();
              };
              coreScript.onerror = () => {
                console.error(`Failed to load ffmpeg-core.js from ${coreUrl}`);
                reject(new Error(`Failed to load ffmpeg-core.js from ${cdnUrl}`));
              };
              document.head.appendChild(coreScript);
            });

            // 等待FFmpeg核心可用（尝试不同的全局变量名）
            let ffmpegCore = null;
            let attempts = 0;
            while (!ffmpegCore && attempts < 50) {
              // 尝试不同的全局变量名，包括新发现的createFFmpegCore
              ffmpegCore = window.FFmpegCore || window.FFmpeg || window.Module || window.createFFmpeg || window.createFFmpegCore;
              if (!ffmpegCore) {
                console.log('Waiting for FFmpeg core to be available...');
                // 检查所有可能的全局变量
                console.log('All global variables check:');
                console.log('- FFmpegCore:', typeof window.FFmpegCore);
                console.log('- FFmpeg:', typeof window.FFmpeg);
                console.log('- Module:', typeof window.Module);
                console.log('- createFFmpeg:', typeof window.createFFmpeg);
                console.log('- createFFmpegCore:', typeof window.createFFmpegCore);
                await new Promise(resolve => setTimeout(resolve, 100));
                attempts++;
              }
            }

            if (!ffmpegCore) {
              // 尝试直接下载wasm文件
              console.log('FFmpeg core not available, trying to download wasm file directly...');
              try {
                // 直接使用CDN URL下载wasm文件
                console.log('Downloading wasm file directly from:', wasmUrl);
                const response = await fetch(wasmUrl);
                if (response.ok) {
                  console.log('Wasm file downloaded successfully:', response.status);
                  // 尝试再次检查全局变量，包括createFFmpegCore
                  ffmpegCore = window.FFmpegCore || window.FFmpeg || window.Module || window.createFFmpeg || window.createFFmpegCore;
                  if (!ffmpegCore) {
                    console.log('Final global variables check after wasm download:');
                    console.log('- FFmpegCore:', typeof window.FFmpegCore);
                    console.log('- FFmpeg:', typeof window.FFmpeg);
                    console.log('- Module:', typeof window.Module);
                    console.log('- createFFmpeg:', typeof window.createFFmpeg);
                    console.log('- createFFmpegCore:', typeof window.createFFmpegCore);
                    // 尝试使用更兼容的方式
                    console.log('Trying alternative approach...');
                    // 检查是否有其他可能的全局变量
                    for (const key in window) {
                      if (key.toLowerCase().includes('ffmpeg') || key === 'Module') {
                        console.log(`Found potential global variable: ${key}`);
                      }
                    }
                    throw new Error('FFmpeg core is not available even after downloading wasm file');
                  }
                } else {
                  console.error('Failed to download wasm file:', response.status, response.statusText);
                }
              } catch (error) {
                console.error('Error downloading wasm file directly:', error);
              }
            }

            if (!ffmpegCore) {
              // 尝试使用备选方案
              console.log('Trying fallback approach...');
              try {
                // 检查是否有createFFmpeg函数
                if (window.createFFmpeg) {
                  console.log('Using createFFmpeg function...');
                  ffmpegCore = window.createFFmpeg;
                } else {
                  throw new Error('No FFmpeg core found after all attempts');
                }
              } catch (error) {
                console.error('Fallback approach failed:', error);
                throw new Error('FFmpeg core is not available after loading script');
              }
            }
            
            console.log('FFmpeg core found:', ffmpegCore);
            console.log('FFmpeg core type:', typeof ffmpegCore);

            console.log('FFmpeg core is available, creating instance...');

            // 检查ffmpegCore的类型并创建实例
            if (typeof ffmpegCore === 'function') {
              // 如果是函数，直接调用它
              console.log('Using ffmpegCore as function...');
              try {
                this.core = await ffmpegCore({
                  corePath: `${cdnUrl}/ffmpeg-core.js`,
                  wasmPath: `${cdnUrl}/ffmpeg-core.wasm`,
                  log: true
                });
                console.log('FFmpeg instance created using function approach');
              } catch (error) {
                console.error('Error creating FFmpeg instance as function:', error);
                // 尝试其他方法
                console.log('Trying alternative function approach...');
                this.core = ffmpegCore;
              }
            } else if (typeof ffmpegCore.create === 'function') {
              // 如果有create方法，使用它
              console.log('Using create method...');
              this.core = await ffmpegCore.create({
                mainScriptUrlOrBlob: `${cdnUrl}/ffmpeg-core.js`,
                locateFile: (path, prefix) => {
                  if (path.endsWith('.wasm')) {
                    console.log('Loading wasm file from:', `${cdnUrl}/ffmpeg-core.wasm`);
                    return `${cdnUrl}/ffmpeg-core.wasm`;
                  }
                  return prefix + path;
                },
                print: (message) => {
                  console.log('[FFmpeg]', message);
                },
                printErr: (message) => {
                  console.error('[FFmpeg]', message);
                },
                onProgress: (progress) => {
                  const value = Math.min(100, Math.round(progress * 100));
                  this.progress = value;
                  this.emitProgress(value);
                  console.log('FFmpeg progress:', value + '%');
                }
              });
              console.log('FFmpeg instance created using create method');
            } else {
              // 直接使用核心实例
              console.log('Using core instance directly');
              // 尝试设置locateFile方法（如果可用）
              if (typeof ffmpegCore.locateFile === 'function') {
                console.log('Setting locateFile for core instance');
                const originalLocateFile = ffmpegCore.locateFile;
                ffmpegCore.locateFile = (path, prefix) => {
                  if (path.endsWith('.wasm')) {
                    console.log('Loading wasm file from:', `${cdnUrl}/ffmpeg-core.wasm`);
                    return `${cdnUrl}/ffmpeg-core.wasm`;
                  }
                  return originalLocateFile ? originalLocateFile(path, prefix) : prefix + path;
                };
              } else if (typeof ffmpegCore.Module !== 'undefined' && typeof ffmpegCore.Module.locateFile === 'function') {
                // 尝试通过Module设置
                console.log('Setting locateFile for Module');
                const originalLocateFile = ffmpegCore.Module.locateFile;
                ffmpegCore.Module.locateFile = (path, prefix) => {
                  if (path.endsWith('.wasm')) {
                    console.log('Loading wasm file from:', `${cdnUrl}/ffmpeg-core.wasm`);
                    return `${cdnUrl}/ffmpeg-core.wasm`;
                  }
                  return originalLocateFile ? originalLocateFile(path, prefix) : prefix + path;
                };
              } else {
                console.log('No locateFile method found, wasm file loading may fail');
              }
              this.core = ffmpegCore;
              console.log('FFmpeg instance set to core directly');
            }
            
            console.log('Final FFmpeg core instance:', this.core);
            console.log('Final FFmpeg core type:', typeof this.core);

            // 只有在没有首选CDN时才保存
            if (!this.preferredCdn) {
              this.preferredCdn = cdnUrl;
              try {
                localStorage.setItem(FFMPEG_PREFERRED_CDN_KEY, cdnUrl);
              } catch (e) {
                console.error('Failed to save preferred CDN:', e);
              }
            }

            console.log('FFmpeg core instance created successfully!');
            
            // 检查FFmpeg实例是否真正可用
            if (!this.core || typeof this.core !== 'object') {
              throw new Error('FFmpeg core instance is not valid');
            }
            
            this.loaded = true;
            this.setStatus("idle");
            console.log('FFmpeg core load process completed');
            return;
          } catch (error) {
            console.error(`Error loading from ${cdnUrl}:`, error);
            lastError = error;
            // 继续尝试下一个CDN
          }
        }

        // 如果所有CDN都失败了
        if (lastError) {
          throw lastError;
        } else {
          throw new Error('All CDN sources failed');
        }
      } catch (error) {
        console.error('Error loading FFmpeg core:', error);
        this.setStatus("error");
        throw error;
      } finally {
        this.loadTask = null;
        console.log('FFmpeg core load task cleared');
      }
    })();

    return this.loadTask;
  }

  // 从缓存获取URL
  async getCachedUrl(url, mimeType) {
    if (typeof caches === 'undefined') {
      return null;
    }
    
    try {
      const cache = await caches.open(FFMPEG_CORE_CACHE_NAME);
      const cachedResponse = await cache.match(url);
      
      if (cachedResponse && cachedResponse.ok) {
        console.log(`Using cached version of ${url}`);
        const blob = await cachedResponse.blob();
        return URL.createObjectURL(blob);
      }
      
      return null;
    } catch (error) {
      console.error('Error accessing cache:', error);
      return null;
    }
  }
  
  // 保存到缓存
  async saveToCache(url, response, mimeType) {
    if (typeof caches === 'undefined') {
      return;
    }
    
    try {
      const cache = await caches.open(FFMPEG_CORE_CACHE_NAME);
      // 克隆响应，因为响应只能使用一次
      const clonedResponse = response.clone();
      await cache.put(url, clonedResponse);
      console.log(`Saved ${url} to cache`);
    } catch (error) {
      console.error('Error saving to cache:', error);
    }
  }

  async toOGG(file, options, progressCallback) {
    this.progress = 0;
    this.emitProgress(0);
    if (progressCallback) progressCallback(0);
    this.setStatus("loading");

    try {
      await this.load();

      if (!this.core) {
        this.setStatus("error");
        throw new Error("FFmpeg core not initialized");
      }

      console.log('FFmpeg core instance methods:', Object.keys(this.core));

      // 检查是否有ready Promise
      if (this.core.ready) {
        console.log('Waiting for FFmpeg core to be ready...');
        await this.core.ready;
        console.log('FFmpeg core is ready');
        if (progressCallback) progressCallback(10);
      }

      const inputName = "input" + Date.now();
      const outputName = "output.ogg";

      console.log('Reading input file...');
      const fileData = await file.arrayBuffer();
      const inputData = new Uint8Array(fileData);
      if (progressCallback) progressCallback(20);

      // 写入输入文件
      console.log('Writing input file to virtual filesystem...');
      if (this.core.FS && typeof this.core.FS.writeFile === 'function') {
        this.core.FS.writeFile(inputName, inputData);
      } else if (this.core.writeFile) {
        await this.core.writeFile(inputName, inputData);
      } else {
        throw new Error('No writeFile method found in FFmpeg core');
      }
      if (progressCallback) progressCallback(30);

      // 执行 FFmpeg 命令
      console.log('Executing FFmpeg command...');
      const args = [
        "-i", inputName,
        "-vn",
        "-acodec", "libvorbis",
        "-ar", String(options?.sampleRate ?? 44100),
        "-ac", String(options?.channels ?? 2),
        "-y",
        outputName
      ];

      console.log('FFmpeg args:', args.join(' '));
      
      // 尝试不同的执行方法
      let ret;
      // 更详细的日志，查看core对象结构
      console.log('FFmpeg core detailed structure:');
      console.log('- callMain:', typeof this.core.callMain, this.core.callMain);
      console.log('- exec:', typeof this.core.exec, this.core.exec);
      console.log('- run:', typeof this.core.run, this.core.run);
      console.log('- Module:', typeof this.core.Module, this.core.Module);
      
      // 模拟转换进度
      let progressInterval;
      if (progressCallback) {
        let currentProgress = 30;
        progressInterval = setInterval(() => {
          currentProgress += 5;
          if (currentProgress < 90) {
            progressCallback(currentProgress);
          }
        }, 1000);
      }
      
      // 尝试callMain，但添加更严格的检查
      if (typeof this.core.callMain === 'function') {
        try {
          console.log('Using callMain method...');
          ret = this.core.callMain(args);
        } catch (callMainError) {
          console.error('Error with callMain:', callMainError);
          // 如果callMain失败，尝试其他方法
          if (typeof this.core.exec === 'function') {
            console.log('callMain failed, using exec method...');
            ret = await this.core.exec(...args);
          } else if (typeof this.core.run === 'function') {
            console.log('callMain failed, using run method...');
            ret = await this.core.run(...args);
          } else if (this.core.Module && typeof this.core.Module.callMain === 'function') {
            console.log('callMain failed, using Module.callMain method...');
            ret = this.core.Module.callMain(args);
          } else {
            throw new Error('No valid execute method found in FFmpeg core');
          }
        }
      } else if (typeof this.core.exec === 'function') {
        console.log('Using exec method...');
        ret = await this.core.exec(...args);
      } else if (typeof this.core.run === 'function') {
        console.log('Using run method...');
        ret = await this.core.run(...args);
      } else if (this.core.Module && typeof this.core.Module.callMain === 'function') {
        console.log('Using Module.callMain method...');
        ret = this.core.Module.callMain(args);
      } else {
        throw new Error('No execute method found in FFmpeg core');
      }
      
      // 清除进度间隔
      if (progressInterval) {
        clearInterval(progressInterval);
      }
      
      console.log('FFmpeg execution result:', ret);
      if (progressCallback) progressCallback(90);
      
      if (ret !== 0) {
        throw new Error(`FFmpeg exited with code ${ret}`);
      }

      // 读取输出文件
      console.log('Reading output file...');
      let outputData;
      if (this.core.FS && typeof this.core.FS.readFile === 'function') {
        outputData = this.core.FS.readFile(outputName);
      } else if (this.core.readFile) {
        outputData = await this.core.readFile(outputName);
      } else {
        throw new Error('No readFile method found in FFmpeg core');
      }
      console.log('Output file size:', outputData.length, 'bytes');
      if (progressCallback) progressCallback(95);

      // 清理文件
      console.log('Cleaning up virtual filesystem...');
      if (this.core.FS && typeof this.core.FS.unlink === 'function') {
        this.core.FS.unlink(inputName);
        this.core.FS.unlink(outputName);
      } else if (this.core.deleteFile) {
        await this.core.deleteFile(inputName);
        await this.core.deleteFile(outputName);
      } else {
        console.warn('No unlink method found in FFmpeg core, skipping cleanup');
      }

      const blob = new Blob([outputData], { type: "audio/ogg" });
      const url = URL.createObjectURL(blob);

      this.progress = 100;
      this.emitProgress(100);
      if (progressCallback) progressCallback(100);
      this.setStatus("success");

      console.log('Audio conversion completed successfully!');
      return { blob, url };
    } catch (error) {
      console.error('Error in toOGG:', error);
      this.setStatus("error");
      throw error;
    }
  }
}

// 创建 FFmpegService 实例
export const ffmpegService = new FFmpegService();

// 更换FFmpeg下载源
export function showFfmpegErrorModal() {
    // 关闭"启用音频格式转换"开关
    const audioProcessingToggle = document.getElementById('audioProcessingToggle');
    if (audioProcessingToggle) {
        audioProcessingToggle.checked = false;
    }

    const dialog = createMduiDialog({
        headline: i18n.t('ffmpeg.error.title', 'FFmpeg加载失败'),
        description: i18n.t('ffmpeg.error.message', '请确认网络通畅并刷新页面'),
        closeOnOverlayClick: true
    });

    addDialogAction(dialog, {
        id: 'refreshPageBtn',
        label: i18n.t('ffmpeg.error.refresh', '刷新页面'),
        variant: 'filled',
        onClick: () => location.reload()
    });

    addDialogAction(dialog, {
        id: 'cancelErrorBtn',
        label: i18n.t('modal.confirm', '确定'),
        variant: 'text',
        onClick: () => closeMduiDialog(dialog)
    });

    openMduiDialog(dialog);
}

// 使用FFmpegService将音频转换为OGG格式
export function updateFfmpegStatus(status) {
    const statusDot = document.getElementById('ffmpegStatusDot');
    const statusText = document.getElementById('ffmpegStatusText');
    
    if (statusDot && statusText) {
        // 移除所有状态类
        statusDot.className = 'status-dot';
        
        switch (status) {
            case 'ready':
                statusDot.classList.add('ready');
                statusText.textContent = i18n.t('ffmpeg.ready', 'FFmpeg已就绪');
                break;
            case 'error':
                statusDot.classList.add('error');
                statusText.textContent = i18n.t('ffmpeg.not_loaded', 'FFmpeg未加载');
                break;
            case 'checking':
                statusDot.classList.add('checking');
                statusText.textContent = i18n.t('ffmpeg.checking_status', 'FFmpeg状态检查中...');
                break;
            case 'loading':
                statusDot.classList.add('checking');
                statusText.textContent = i18n.t('ffmpeg.loading', 'FFmpeg加载中...');
                break;
        }
    }
}

// 页面加载完成后自动检查并加载FFmpeg
export async function loadFfmpegIfNeeded() {
  // 检查是否有首选CDN，如果没有，显示选择弹窗
  if (!ffmpegService.preferredCdn) {
    // 循环直到用户选择一个CDN
    let selectedCdn = null;
    while (!selectedCdn) {
      selectedCdn = await showCdnSelectionModal();
      // 由于我们已经移除了取消按钮，这里实际上不会返回null
    }
    // 更新首选CDN
    ffmpegService.preferredCdn = selectedCdn;
  }
  
  // 更新状态为加载中
  updateFfmpegStatus('loading');
  
  // 显示下载弹窗
  showFfmpegDownloadModal();
  
  try {
    // 尝试加载FFmpeg核心
    console.log('尝试加载FFmpeg核心...');
    await ffmpegService.load();
    
    // 隐藏下载弹窗
    hideFfmpegDownloadModal();
    
    // 检查FFmpeg是否真正加载成功且核心实例存在
    if (ffmpegService.loaded && ffmpegService.core) {
        // 更新状态为就绪
        updateFfmpegStatus('ready');
        console.log('FFmpeg加载成功');
    } else {
        // 隐藏下载弹窗
        hideFfmpegDownloadModal();
        
        // 显示错误信息，告知用户FFmpeg加载失败
        showErrorModal(i18n.t('ffmpeg.error.message', '请确认网络通畅并刷新页面'));
        
        // 更新状态为错误
        updateFfmpegStatus('error');
        console.log('FFmpeg加载失败：核心实例不存在');
    }
  } catch (error) {
    console.error('加载FFmpeg失败:', error);
    
    // 隐藏下载弹窗
    hideFfmpegDownloadModal();
    
    // 显示错误信息，告知用户FFmpeg加载失败
    showErrorModal(i18n.t('ffmpeg.error.message', '请确认网络通畅并刷新页面'));
    
    // 更新状态为错误
    updateFfmpegStatus('error');
    console.log('FFmpeg加载失败');
  }
}

// 显示FFmpeg下载弹窗
export function showFfmpegDownloadModal() {
    const modal = document.getElementById('ffmpegDownloadModal');
    const progressBar = document.getElementById('ffmpegDownloadProgress');
    const progressText = document.getElementById('ffmpegDownloadProgressText');
    
    if (modal && progressBar && progressText) {
        // 更新弹窗内容为i18n翻译
        const h3 = modal.querySelector('h3');
        const p = modal.querySelector('p');
        if (h3) {
            h3.textContent = i18n.t('modal.ffmpeg.load_ffmpeg', '加载FFmpeg');
        }
        if (p) {
            p.textContent = i18n.t('modal.ffmpeg.downloading', '正在下载FFmpeg核心文件，请稍候...');
        }
        
        // 添加说明文字
        let noteElement = modal.querySelector('.ffmpeg-required-note');
        if (!noteElement) {
            noteElement = document.createElement('p');
            noteElement.className = 'ffmpeg-required-note';
            noteElement.style.cssText = 'color: #999; font-size: 12px; margin-top: 10px; text-align: center;';
            modal.appendChild(noteElement);
        }
        noteElement.textContent = i18n.t('ffmpeg.required_note', '转换音频格式必须的东西，如果不下载将无法转换音频格式');
        
        // 添加首次加载提示
        let firstLoadNote = modal.querySelector('.ffmpeg-first-load-note');
        if (!firstLoadNote) {
            firstLoadNote = document.createElement('p');
            firstLoadNote.className = 'ffmpeg-first-load-note';
            firstLoadNote.style.cssText = 'color: #666; font-size: 12px; margin-top: 5px; text-align: center;';
            modal.appendChild(firstLoadNote);
        }
        firstLoadNote.textContent = i18n.t('ffmpeg.first_load_note', '首次加载较慢，需要耐心等待');
        
        // 重置进度条
        progressBar.value = 0;

        // 显示对话框
        openMduiDialog(modal);
        
        // 模拟进度文本
        let textProgress = 0;
        // 随机生成时间范围
        const phase1Duration = 30000 + Math.random() * 10000; // 30-40秒
        const phase2Duration = 20000 + Math.random() * 5000;  // 20-25秒
        
        // 计算每200ms的进度增量
        const phase1Increment = 80 / (phase1Duration / 200);
        const phase2Increment = 19 / (phase2Duration / 200);
        
        const textInterval = setInterval(() => {
            if (textProgress < 80) {
                // 从0%到80%用随机30-40秒
                textProgress += phase1Increment;
                progressText.textContent = `${Math.round(textProgress)}%`;
            } else if (textProgress < 99) {
                // 从80%到99%用随机20-25秒
                textProgress += phase2Increment;
                progressText.textContent = `${Math.round(textProgress)}%`;
            }
            progressBar.value = Math.min(textProgress, 99) / 100;
        }, 200);
        
        // 监听FFmpeg加载进度，实时更新UI
        // onProgress 会立即回调一次，先声明占位函数，避免回调里提前引用 unsubscribe
        let unsubscribe = () => {};
        unsubscribe = ffmpegService.onProgress((progress) => {
            console.log('FFmpeg load progress:', progress);
            if (progress >= 100) {
                clearInterval(textInterval);
                progressText.textContent = '100%';
                progressBar.value = 1;
                // 取消订阅
                unsubscribe();
            }
        });
    }
}

// 隐藏FFmpeg下载弹窗
export function hideFfmpegDownloadModal() {
    const modal = document.getElementById('ffmpegDownloadModal');
    if (modal) {
        closeMduiDialog(modal, { remove: false });
    }
}

// 打包压缩功能
