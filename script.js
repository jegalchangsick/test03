
document.addEventListener('DOMContentLoaded', function() {
    const dateInput = document.getElementById('meal-date');
    const searchBtn = document.getElementById('search-btn');
    const loading = document.getElementById('loading');
    const mealInfo = document.getElementById('meal-info');
    const errorMessage = document.getElementById('error-message');
    const mealDateDisplay = document.getElementById('meal-date-display');
    const breakfastMenu = document.getElementById('breakfast-menu');
    const lunchMenu = document.getElementById('lunch-menu');
    const dinnerMenu = document.getElementById('dinner-menu');
    const nutritionToggle = document.getElementById('nutrition-toggle');
    const leftoverToggle = document.getElementById('leftover-toggle');
    
    // 로컬 스토리지에서 좋아하는 메뉴와 잔반량 데이터 관리
    let likedMenus = JSON.parse(localStorage.getItem('likedMenus') || '{}');
    let leftoverData = JSON.parse(localStorage.getItem('leftoverData') || '{}');

    // 오늘 날짜를 기본값으로 설정
    const today = new Date();
    const todayString = today.toISOString().split('T')[0];
    dateInput.value = todayString;

    // 검색 버튼 클릭 이벤트
    searchBtn.addEventListener('click', function() {
        const selectedDate = dateInput.value;
        if (selectedDate) {
            getMealInfo(selectedDate);
        } else {
            showError('날짜를 선택해주세요.');
        }
    });

    // 엔터키 이벤트
    dateInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchBtn.click();
        }
    });

    // 토글 이벤트 리스너
    nutritionToggle.addEventListener('change', function() {
        toggleNutritionInfo(this.checked);
    });

    leftoverToggle.addEventListener('change', function() {
        toggleLeftoverInputs(this.checked);
    });

    // 급식정보 조회 함수
    async function getMealInfo(date) {
        showLoading();
        
        try {
            const response = await fetch(`/api/meal/${date}`);
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }
            
            displayMealInfo(data, date);
            
        } catch (error) {
            console.error('급식정보 조회 중 오류:', error);
            showError('급식정보를 불러오는데 실패했습니다. 잠시 후 다시 시도해주세요.');
        }
    }

    // 급식정보 화면 표시 함수
    function displayMealInfo(data, date) {
        hideAll();
        
        // 날짜 표시
        const dateObj = new Date(date);
        const options = { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric', 
            weekday: 'long' 
        };
        mealDateDisplay.textContent = dateObj.toLocaleDateString('ko-KR', options) + ' 급식정보';
        
        // 각 식사 메뉴 및 영양정보 표시
        displayMealSection(breakfastMenu, data.breakfast, '조식');
        displayMealSection(lunchMenu, data.lunch, '중식');  
        displayMealSection(dinnerMenu, data.dinner, '석식');
        
        // 하루 총 영양정보 표시
        displayDailyNutrition(data.daily_total);
        
        mealInfo.style.display = 'block';
    }

    // 각 식사 섹션 표시 함수
    function displayMealSection(container, mealData, mealType) {
        container.innerHTML = '';
        
        const menuItems = mealData.menu;
        const nutrition = mealData.nutrition;
        const currentDate = dateInput.value;
        
        if (menuItems && menuItems.length > 0) {
            // 메뉴 표시
            menuItems.forEach((item, index) => {
                if (item.trim()) {
                    const li = document.createElement('li');
                    const nutritionItem = nutrition.items[index];
                    const menuKey = `${currentDate}_${mealType}_${item.trim()}`;
                    const isLiked = likedMenus[menuKey] || false;
                    const leftoverAmount = leftoverData[menuKey] || 0;
                    
                    li.innerHTML = `
                        <div class="menu-item">
                            <div class="menu-item-content">
                                <span class="food-name">${item.trim()}</span>
                            </div>
                            <div class="menu-item-actions">
                                <span class="calories nutrition-details">${nutritionItem ? nutritionItem.calories + 'kcal' : ''}</span>
                                <button class="heart-btn ${isLiked ? 'liked' : ''}" data-menu="${menuKey}">
                                    ${isLiked ? '❤️' : '🤍'}
                                </button>
                            </div>
                        </div>
                        <input type="number" class="leftover-input" 
                               data-menu="${menuKey}" 
                               value="${leftoverAmount}" 
                               min="0" max="100" 
                               placeholder="잔반량(%)" 
                               style="display: ${leftoverToggle.checked ? 'block' : 'none'}">
                        <div class="leftover-info nutrition-details" style="display: ${leftoverAmount > 0 && leftoverToggle.checked ? 'block' : 'none'}">
                            실제 섭취량: ${Math.round((100 - leftoverAmount) / 100 * (nutritionItem ? nutritionItem.calories : 0))}kcal
                        </div>
                    `;
                    container.appendChild(li);
                }
            });
            
            // 식사별 총 영양정보 표시
            const nutritionSummary = document.createElement('li');
            nutritionSummary.className = 'nutrition-summary';
            nutritionSummary.innerHTML = `
                <div class="nutrition-info">
                    <strong>총 ${nutrition.total.calories}kcal</strong>
                    <div class="macros">
                        <span class="carbs">탄수화물: ${nutrition.total.carbs}g</span>
                        <span class="protein">단백질: ${nutrition.total.protein}g</span>
                        <span class="fat">지방: ${nutrition.total.fat}g</span>
                    </div>
                </div>
            `;
            container.appendChild(nutritionSummary);
            
        } else {
            const li = document.createElement('li');
            li.className = 'empty-meal';
            li.textContent = `${mealType} 정보가 없습니다.`;
            container.appendChild(li);
        }
    }

    // 하루 총 영양정보 표시
    function displayDailyNutrition(dailyTotal) {
        // 기존 총합 정보가 있으면 제거
        const existingSummary = document.querySelector('.daily-nutrition-summary');
        if (existingSummary) {
            existingSummary.remove();
        }
        
        const dailySummary = document.createElement('div');
        dailySummary.className = 'daily-nutrition-summary';
        dailySummary.innerHTML = `
            <h3>오늘 총 섭취 영양정보</h3>
            <div class="daily-nutrition">
                <div class="total-calories">
                    <span class="label">총 칼로리</span>
                    <span class="value">${dailyTotal.calories} kcal</span>
                </div>
                <div class="macros-breakdown">
                    <div class="macro-item carbs">
                        <span class="macro-label">탄수화물</span>
                        <span class="macro-value">${dailyTotal.carbs}g</span>
                        <span class="macro-calories">(${dailyTotal.carbs * 4}kcal)</span>
                    </div>
                    <div class="macro-item protein">
                        <span class="macro-label">단백질</span>
                        <span class="macro-value">${dailyTotal.protein}g</span>
                        <span class="macro-calories">(${dailyTotal.protein * 4}kcal)</span>
                    </div>
                    <div class="macro-item fat">
                        <span class="macro-label">지방</span>
                        <span class="macro-value">${dailyTotal.fat}g</span>
                        <span class="macro-calories">(${dailyTotal.fat * 9}kcal)</span>
                    </div>
                </div>
                <div class="macro-chart">
                    <div class="chart-bar">
                        <div class="carb-bar" style="width: ${(dailyTotal.carbs * 4 / dailyTotal.calories * 100).toFixed(1)}%"></div>
                        <div class="protein-bar" style="width: ${(dailyTotal.protein * 4 / dailyTotal.calories * 100).toFixed(1)}%"></div>
                        <div class="fat-bar" style="width: ${(dailyTotal.fat * 9 / dailyTotal.calories * 100).toFixed(1)}%"></div>
                    </div>
                    <div class="chart-labels">
                        <span>탄수화물 ${(dailyTotal.carbs * 4 / dailyTotal.calories * 100).toFixed(1)}%</span>
                        <span>단백질 ${(dailyTotal.protein * 4 / dailyTotal.calories * 100).toFixed(1)}%</span>
                        <span>지방 ${(dailyTotal.fat * 9 / dailyTotal.calories * 100).toFixed(1)}%</span>
                    </div>
                </div>
            </div>
        `;
        
        mealInfo.appendChild(dailySummary);
    }

    // 로딩 화면 표시
    function showLoading() {
        hideAll();
        loading.style.display = 'block';
    }

    // 오류 메시지 표시
    function showError(message) {
        hideAll();
        errorMessage.querySelector('p').textContent = message;
        errorMessage.style.display = 'block';
    }

    // 모든 표시 요소 숨기기
    function hideAll() {
        loading.style.display = 'none';
        mealInfo.style.display = 'none';
        errorMessage.style.display = 'none';
    }

    // 하트 버튼 클릭 이벤트 (이벤트 위임 사용)
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('heart-btn')) {
            const menuKey = e.target.dataset.menu;
            const isLiked = !likedMenus[menuKey];
            
            likedMenus[menuKey] = isLiked;
            localStorage.setItem('likedMenus', JSON.stringify(likedMenus));
            
            e.target.textContent = isLiked ? '❤️' : '🤍';
            e.target.classList.toggle('liked', isLiked);
        }
    });

    // 잔반량 입력 이벤트 (이벤트 위임 사용)
    document.addEventListener('input', function(e) {
        if (e.target.classList.contains('leftover-input')) {
            const menuKey = e.target.dataset.menu;
            const leftoverAmount = parseInt(e.target.value) || 0;
            
            leftoverData[menuKey] = leftoverAmount;
            localStorage.setItem('leftoverData', JSON.stringify(leftoverData));
            
            // 실제 섭취 칼로리 업데이트
            const li = e.target.parentElement;
            const caloriesSpan = li.querySelector('.calories');
            const leftoverInfo = li.querySelector('.leftover-info');
            
            if (caloriesSpan && leftoverInfo) {
                const originalCalories = parseInt(caloriesSpan.textContent) || 0;
                const actualCalories = Math.round((100 - leftoverAmount) / 100 * originalCalories);
                
                leftoverInfo.innerHTML = `실제 섭취량: ${actualCalories}kcal`;
                leftoverInfo.style.display = leftoverAmount > 0 && leftoverToggle.checked ? 'block' : 'none';
            }
        }
    });

    // 영양정보 토글 함수
    function toggleNutritionInfo(show) {
        const nutritionElements = document.querySelectorAll('.nutrition-details');
        nutritionElements.forEach(element => {
            element.style.display = show ? 'block' : 'none';
        });
    }

    // 잔반량 입력 토글 함수
    function toggleLeftoverInputs(show) {
        const leftoverInputs = document.querySelectorAll('.leftover-input');
        const leftoverInfos = document.querySelectorAll('.leftover-info');
        
        leftoverInputs.forEach(input => {
            input.style.display = show ? 'block' : 'none';
        });
        
        leftoverInfos.forEach(info => {
            const leftoverAmount = parseInt(info.parentElement.querySelector('.leftover-input').value) || 0;
            info.style.display = show && leftoverAmount > 0 ? 'block' : 'none';
        });
    }

    // 페이지 로드시 오늘 급식정보 자동 조회
    getMealInfo(todayString);
});
