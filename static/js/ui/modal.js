// MDUI Dialog 封装：统一创建、打开、关闭动态对话框
export function createMduiDialog({
    id,
    headline = '',
    description = '',
    icon,
    content = '',
    className = '',
    closeOnOverlayClick = false,
    closeOnEsc = false
} = {}) {
    const dialog = document.createElement('mdui-dialog');
    if (id) dialog.id = id;
    if (className) dialog.className = className;
    dialog.headline = headline;
    dialog.description = description;
    if (icon) dialog.icon = icon;
    dialog.closeOnOverlayClick = closeOnOverlayClick;
    dialog.closeOnEsc = closeOnEsc;
    if (content) dialog.innerHTML = content;
    document.body.appendChild(dialog);
    return dialog;
}

export function addDialogAction(dialog, {
    id,
    label,
    variant = 'text',
    onClick,
    disabled = false
} = {}) {
    const button = document.createElement('mdui-button');
    button.setAttribute('slot', 'action');
    button.setAttribute('variant', variant);
    if (id) button.id = id;
    button.textContent = label;
    button.disabled = disabled;
    if (onClick) button.addEventListener('click', (event) => onClick(event, dialog, button));
    dialog.appendChild(button);
    return button;
}

export function openMduiDialog(dialog) {
    if (!dialog) return;
    if (!dialog.isConnected) document.body.appendChild(dialog);
    dialog.open = true;
}

export function closeMduiDialog(dialog, { remove = true } = {}) {
    if (!dialog) return;
    if (remove) {
        if (!dialog.open) {
            dialog.remove();
            return;
        }
        dialog.addEventListener('closed', () => dialog.remove(), { once: true });
    }
    dialog.open = false;
}
