// 全局变量
let currentGroupCode = '';
let currentUserName = '';
let syncInterval = null;
let userAssigned = false;

// DOM元素
const loginPage = document.getElementById('loginPage');
const mainPage = document.getElementById('mainPage');
const groupCodeInput = document.getElementById('groupCodeInput');
const userNameInput = document.getElementById('userNameInput');
const loginBtn = document.getElementById('loginBtn');
const currentGroupCodeDisplay = document.getElementById('currentGroupCodeDisplay');
const currentUserNameDisplay = document.getElementById('currentUserNameDisplay');
const userStatusDisplay = document.getElementById('userStatusDisplay');
const participantCountDisplay = document.getElementById('participantCountDisplay');
const participantsList = document.getElementById('participantsList');
const drawBtn = document.getElementById('drawBtn');
const refreshBtn = document.getElementById('refreshBtn');
const logoutBtn = document.getElementById('logoutBtn');
const toast = document.getElementById('toast');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');

// 分组DOM元素
const tianCount = document.getElementById('tianCount');
const yaoCount = document.getElementById('yaoCount');
const duCount = document.getElementById('duCount');
const tianMembers = document.getElementById('tianMembers');
const yaoMembers = document.getElementById('yaoMembers');
const duMembers = document.getElementById('duMembers');
const historyList = document.getElementById('historyList');

// 初始化：检查是否有已登录的用户
function init() {
    const savedUser = sessionStorage.getItem('groupSelectionUser');
    const savedGroup = sessionStorage.getItem('groupSelectionGroup');
    
    if (savedUser && savedGroup) {
        // 自动登录
        currentUserName = savedUser;
        currentGroupCode = savedGroup;
        showMainPage();
        startSyncing();
    } else {
        showLoginPage();
    }
    
    // 设置事件监听器
    setupEventListeners();
}

// 设置事件监听器
function setupEventListeners() {
    loginBtn.addEventListener('click', handleLogin);
    groupCodeInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    userNameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    
    drawBtn.addEventListener('click', handleDraw);
    refreshBtn.addEventListener('click', refreshGroupStatus);
    logoutBtn.addEventListener('click', handleLogout);
}

// 显示登录页面
function showLoginPage() {
    loginPage.classList.add('active');
    mainPage.classList.remove('active');
}

// 显示主页面
function showMainPage() {
    loginPage.classList.remove('active');
    mainPage.classList.add('active');
    
    // 更新显示信息
    currentGroupCodeDisplay.textContent = currentGroupCode;
    currentUserNameDisplay.textContent = currentUserName;
}

// 处理登录
async function handleLogin() {
    const groupCode = groupCodeInput.value.trim().toUpperCase();
    const userName = userNameInput.value.trim();
    
    if (!groupCode || !userName) {
        showToast('组号和昵称不能为空', 'error');
        return;
    }
    
    if (groupCode.length > 10) {
        showToast('组号不能超过10个字符', 'error');
        return;
    }
    
    if (userName.length > 10) {
        showToast('昵称不能超过10个字符', 'error');
        return;
    }
    
    try {
        const response = await fetch('/api/join', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                groupCode: groupCode,
                userName: userName
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            // 登录成功
            currentGroupCode = groupCode;
            currentUserName = userName;
            
            // 保存到sessionStorage
            sessionStorage.setItem('groupSelectionUser', userName);
            sessionStorage.setItem('groupSelectionGroup', groupCode);
            
            // 显示主页面
            showMainPage();
            showToast(`成功加入 ${groupCode} 组`, 'success');
            
            // 开始同步数据
            startSyncing();
            
            // 清空输入框
            groupCodeInput.value = '';
            userNameInput.value = '';
        } else {
            showToast(`登录失败: ${data.error}`, 'error');
        }
    } catch (error) {
        console.error('登录请求失败:', error);
        showToast('网络错误，请检查服务器连接', 'error');
    }
}

// 开始同步数据
function startSyncing() {
    // 立即获取一次状态
    refreshGroupStatus();
    
    // 每3秒同步一次
    if (syncInterval) clearInterval(syncInterval);
    syncInterval = setInterval(refreshGroupStatus, 3000);
}

// 刷新组状态
async function refreshGroupStatus() {
    if (!currentGroupCode) return;
    
    try {
        const response = await fetch(`/api/group/${currentGroupCode}/status`);
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        updateUI(data);
    } catch (error) {
        console.error('获取组状态失败:', error);
        // 如果连续失败，可能是服务器问题
    }
}

// 更新UI
function updateUI(data) {
    // 更新参与者列表
    updateParticipantsList(data.participants);
    
    // 更新分组结果
    updateGroups(data.groups);
    
    // 更新历史记录
    updateHistory(data.history);
    
    // 更新进度
    updateProgress(data.participants);
    
    // 更新状态显示
    updateStatusDisplay(data);
}

// 更新参与者列表
function updateParticipantsList(participants) {
    participantsList.innerHTML = '';
    
    if (!participants || participants.length === 0) {
        participantsList.innerHTML = `
            <div class="loading-placeholder">
                <i class="fas fa-users"></i>
                <div>暂无成员</div>
            </div>
        `;
        return;
    }
    
    // 更新人数显示
    participantCountDisplay.textContent = `${participants.length}/9`;
    
    // 渲染每个参与者
    participants.forEach(participant => {
        const isCurrentUser = participant.name === currentUserName;
        const isAssigned = participant.assigned === 1;
        
        const participantCard = document.createElement('div');
        participantCard.className = `participant-card ${isAssigned ? 'assigned' : ''} ${isCurrentUser ? 'current-user' : ''}`;
        
        let statusText = isAssigned 
            ? `已分配到 ${participant.assigned_group}`
            : '等待抽选';
        
        participantCard.innerHTML = `
            <div class="participant-name">${participant.name}</div>
            <div class="participant-status">${statusText}</div>
        `;
        
        participantsList.appendChild(participantCard);
        
        // 如果是当前用户，更新状态
        if (isCurrentUser) {
            userAssigned = isAssigned;
            userStatusDisplay.textContent = isAssigned 
                ? `已分配到 ${participant.assigned_group}`
                : '等待抽选';
                
            // 更新抽选按钮状态
            if (isAssigned) {
                drawBtn.disabled = true;
                drawBtn.innerHTML = '<i class="fas fa-check-circle"></i> 已抽选';
                drawBtn.style.opacity = '0.7';
            } else {
                drawBtn.disabled = false;
                drawBtn.innerHTML = '<i class="fas fa-random"></i> 随机抽选';
                drawBtn.style.opacity = '1';
            }
        }
    });
}

// 更新分组结果
function updateGroups(groups) {
    // 更新田总组
    updateSingleGroup('tian', groups['田总'] || []);
    // 更新垚总组
    updateSingleGroup('yao', groups['垚总'] || []);
    // 更新嘟嘟组
    updateSingleGroup('du', groups['嘟嘟'] || []);
}

function updateSingleGroup(groupId, members) {
    const countElement = document.getElementById(`${groupId}Count`);
    const membersElement = document.getElementById(`${groupId}Members`);
    
    // 更新计数
    countElement.textContent = `${members.length}/3`;
    
    // 更新成员列表
    membersElement.innerHTML = '';
    
    if (members.length === 0) {
        membersElement.innerHTML = '<div class="empty-message">暂无成员</div>';
        return;
    }
    
    members.forEach((member, index) => {
        const memberItem = document.createElement('div');
        memberItem.className = 'member-item';
        memberItem.innerHTML = `
            <div class="member-number">${index + 1}</div>
            <div class="member-name">${member}</div>
        `;
        membersElement.appendChild(memberItem);
    });
}

// 更新历史记录
function updateHistory(history) {
    historyList.innerHTML = '';
    
    if (!history || history.length === 0) {
        historyList.innerHTML = '<div class="empty-message">暂无抽选记录</div>';
        return;
    }
    
    history.forEach(record => {
        // 格式化时间
        const drawTime = new Date(record.draw_time);
        const timeStr = `${drawTime.getHours().toString().padStart(2, '0')}:${drawTime.getMinutes().toString().padStart(2, '0')}:${drawTime.getSeconds().toString().padStart(2, '0')}`;
        
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        historyItem.innerHTML = `
            <span class="history-time">${timeStr}</span>
            <span class="history-action">${record.user_name} 被分配到 ${record.group_name}</span>
        `;
        historyList.appendChild(historyItem);
    });
}

// 更新进度
function updateProgress(participants) {
    if (!participants) return;
    
    const assignedCount = participants.filter(p => p.assigned === 1).length;
    const totalCount = participants.length;
    const percentage = totalCount > 0 ? (assignedCount / totalCount) * 100 : 0;
    
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `${assignedCount}/${totalCount} 人已抽选`;
}

// 更新状态显示
function updateStatusDisplay(data) {
    // 检查当前用户是否已抽选
    const currentParticipant = data.participants.find(p => p.name === currentUserName);
    if (currentParticipant) {
        userAssigned = currentParticipant.assigned === 1;
    }
}

// 处理抽选
async function handleDraw() {
    if (userAssigned) {
        showToast('您已经抽选过了', 'error');
        return;
    }
    
    if (!currentGroupCode || !currentUserName) {
        showToast('请先登录', 'error');
        return;
    }
    
    try {
        drawBtn.disabled = true;
        drawBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 抽选中...';
        
        const response = await fetch('/api/draw', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                groupCode: currentGroupCode,
                userName: currentUserName
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showToast(`恭喜！您已被分配到 ${data.assignedGroup} 组！`, 'success');
            // 立即刷新状态
            setTimeout(refreshGroupStatus, 500);
        } else {
            showToast(`抽选失败: ${data.error}`, 'error');
            drawBtn.disabled = false;
            drawBtn.innerHTML = '<i class="fas fa-random"></i> 随机抽选';
        }
    } catch (error) {
        console.error('抽选请求失败:', error);
        showToast('网络错误，请重试', 'error');
        drawBtn.disabled = false;
        drawBtn.innerHTML = '<i class="fas fa-random"></i> 随机抽选';
    }
}

// 处理退出
function handleLogout() {
    if (confirm('确定要退出登录吗？')) {
        // 清除同步
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
        }
        
        // 清除sessionStorage
        sessionStorage.removeItem('groupSelectionUser');
        sessionStorage.removeItem('groupSelectionGroup');
        
        // 重置变量
        currentGroupCode = '';
        currentUserName = '';
        userAssigned = false;
        
        // 显示登录页面
        showLoginPage();
        showToast('已退出登录', 'info');
    }
}

// 显示提示消息
function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = 'toast show';
    
    // 3秒后自动隐藏
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', init);