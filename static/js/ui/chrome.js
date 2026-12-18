// 加载动画
export function startLoading() {
    const loader = document.getElementById('loadingOverlay');
    if (loader) loader.style.display = 'flex';
}

export function completeLoading() {
    const loader = document.getElementById('loadingOverlay');
    if (loader) loader.style.display = 'none';
}

startLoading();

// 监听错误，即使有资源加载失败也继续
window.onerror = function() {
    // 不做特殊处理，让加载继续
};

// 页面离开确认 - 恢复默认提示
window.onbeforeunload = function(e) {
    // 显示默认提示
    return i18n.t('ffmpeg.unsaved_changes', '网站可能不会保存您的更改');
};

// 加载函数
export async function loadResources() {
    console.log('开始加载资源');
    
    const loadingBar = document.getElementById('loadingBar');
    
    // 模拟加载进度
    let progress = 0;
    const interval = setInterval(() => {
        progress += 5;
        if (progress > 100) {
            clearInterval(interval);
            // 延迟一点时间再隐藏遮罩，让用户看到加载完成的状态
            setTimeout(() => {
                completeLoading();
            }, 500);
        } else {
            if (loadingBar) {
                loadingBar.value = progress / 100;
            }
        }
    }, 100);
}

// 读取折叠面板当前的展开值
function getCollapseValues(collapse) {
    if (!collapse) return [];
    if (Array.isArray(collapse.value)) return [...collapse.value];
    return collapse.value ? [collapse.value] : [];
}

// 同步折叠面板箭头方向
function syncCollapseIcons(collapse) {
    if (!collapse) return;
    const values = getCollapseValues(collapse);
    collapse.querySelectorAll('mdui-collapse-item').forEach((item) => {
        const icon = item.querySelector('.info-toggle .toggle-icon');
        if (icon) icon.classList.toggle('is-open', values.includes(item.value));
    });
}

// 展开/收起指定折叠面板项
function setCollapseOpen(collapseId, itemValue, open) {
    const collapse = document.getElementById(collapseId);
    if (!collapse) return;
    const values = getCollapseValues(collapse).filter((value) => value !== itemValue);
    if (open) values.push(itemValue);
    collapse.value = values;
    syncCollapseIcons(collapse);
}

// 折叠/展开文件输入区域
export function toggleFileInputs() {
    const collapse = document.getElementById('singleCollapse');
    const open = !getCollapseValues(collapse).includes('single');
    setCollapseOpen('singleCollapse', 'single', open);
}

// 切换介绍部分的显示/隐藏
export function toggleInfo() {
    const collapse = document.getElementById('infoCollapse');
    const open = !getCollapseValues(collapse).includes('info');
    setCollapseOpen('infoCollapse', 'info', open);
}

// 切换批量上传区域的显示/隐藏
export function toggleBatchUpload() {
    const collapse = document.getElementById('batchCollapse');
    const open = !getCollapseValues(collapse).includes('batch');
    setCollapseOpen('batchCollapse', 'batch', open);
}

// 初始化折叠面板箭头同步
function initCollapseIcons() {
    document.querySelectorAll('mdui-collapse').forEach((collapse) => {
        collapse.addEventListener('change', () => syncCollapseIcons(collapse));
        syncCollapseIcons(collapse);
    });
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCollapseIcons);
} else {
    initCollapseIcons();
}

// 生成UUID函数
