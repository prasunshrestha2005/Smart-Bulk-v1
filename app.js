
function showPage(pageId) {

    const target = document.getElementById(pageId);

    if (!target) return;

    document.querySelectorAll(".page")
        .forEach(page => {
            page.classList.remove("active");
        });

    target.classList.add("active");

    document.querySelectorAll(".nav-button")
        .forEach(button => {

            const isActive =
                button.dataset.page === pageId;

            button.classList.toggle(
                "active",
                isActive
            );

            if (isActive) {
                button.setAttribute("aria-current", "page");
            } else {
                button.removeAttribute("aria-current");
            }
        });

    window.scrollTo(0, 0);
}

document.querySelectorAll("[data-page]")
    .forEach(button => {

        button.addEventListener("click", () => {

            showPage(button.dataset.page);

        });
    });


let selectedDate = new Date();

function renderDate() {

    document.getElementById("currentDate")
        .textContent = selectedDate.toLocaleDateString(
            "en-US",
            {
                weekday: "short",
                month: "short",
                day: "numeric"
            }
        );
}

function changeDate(amount) {

    selectedDate.setDate(
        selectedDate.getDate() + amount
    );

    renderDate();
}

document.getElementById("previousDay")
    .addEventListener("click", () => {
        changeDate(-1);
    });

document.getElementById("nextDay")
    .addEventListener("click", () => {
        changeDate(1);
    });


const goals = {
    calories: 3000,
    protein: 140,
    carbs: 400,
    fat: 93,
    sodium: 2300,
    fiber: 30
};

const totals = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    sodium: 0,
    sugar: 0,
    fiber: 0
};

function renderDashboard() {

    const percentage = Math.min(
        totals.calories / goals.calories * 100,
        100
    );

    document.getElementById("calorieRing")
        .style.setProperty(
            "--progress",
            percentage + "%"
        );

    document.getElementById("calorieTotal")
        .textContent =
            Math.round(totals.calories)
                .toLocaleString();

    const remaining =
        goals.calories - totals.calories;

    document.getElementById("remainingCalories")
        .textContent = remaining >= 0
            ? `${Math.round(remaining)} remaining`
            : `${Math.round(-remaining)} over goal`;

    const macros = [
        {
            key: "protein",
            name: "Protein",
            color: "var(--primary)"
        },
        {
            key: "carbs",
            name: "Carbs",
            color: "var(--blue)"
        },
        {
            key: "fat",
            name: "Fat",
            color: "var(--yellow)"
        }
    ];

    document.getElementById("macroGrid")
        .innerHTML = macros.map(macro => {

            const progress = Math.min(
                totals[macro.key] /
                goals[macro.key] * 100,
                100
            );

            return `
                <div>
                    <p class="macro-name">
                        ${macro.name}
                    </p>

                    <p class="macro-value">
                        ${totals[macro.key]}
                        <small>
                            / ${goals[macro.key]}g
                        </small>
                    </p>

                    <div class="progress-bar">
                        <div class="progress-fill"
                             style="
                             width:${progress}%;
                             background:${macro.color}">
                        </div>
                    </div>
                </div>
            `;

        }).join("");

    const micros = [
        ["Sodium", totals.sodium, "mg"],
        ["Sugar", totals.sugar, "g"],
        ["Fiber", totals.fiber, "g"]
    ];

    document.getElementById("microGrid")
        .innerHTML = micros.map(item => `
            <div class="micro-card">
                <p>${item[0]}</p>
                <h3>${item[1]}</h3>
                <p>${item[2]}</p>
            </div>
        `).join("");
}


const mealTypes = [
    {
        name: "Breakfast",
        icon: "sunrise"
    },
    {
        name: "Lunch",
        icon: "sun"
    },
    {
        name: "Dinner",
        icon: "moon"
    },
    {
        name: "Snacks",
        icon: "coffee"
    }
];

function renderMeals() {

    document.getElementById("dailyMeals")
        .innerHTML = mealTypes.map(meal => `

            <button class="meal-card"
                    data-meal="${meal.name}">

                <div class="meal-icon">
                    <i data-lucide="${meal.icon}"></i>
                </div>

                <div class="meal-info">
                    <h3>${meal.name}</h3>
                    <p>No foods logged</p>
                </div>

                <div class="meal-calories">
                    0 kcal
                </div>

                <i data-lucide="plus"></i>

            </button>

        `).join("");

    document.querySelectorAll("[data-meal]")
        .forEach(button => {

            button.addEventListener("click", () => {
                showPage("add");
            });

        });
}


const mealPlan = [
    {
        name: "Breakfast",
        foods: [
            { name: "Eggs", grams: 150 },
            { name: "White bread", grams: 60 },
            { name: "Peanut butter", grams: 32 }
        ]
    },
    {
        name: "Lunch",
        foods: [
            { name: "Cooked white rice", grams: 300 },
            { name: "Cooked chicken", grams: 200 },
            { name: "Lentil soup", grams: 150 },
            { name: "Broccoli", grams: 100 }
        ]
    },
    {
        name: "Dinner",
        foods: [
            { name: "Cooked white rice", grams: 300 },
            { name: "Cooked chicken", grams: 200 },
            { name: "Lentil soup", grams: 150 }
        ]
    },
    {
        name: "Snacks",
        foods: [
            { name: "Banana", grams: 120 },
            { name: "Peanut butter", grams: 32 }
        ]
    }
];

function renderMealPlan() {

    document.getElementById("mealPlan")
        .innerHTML = mealPlan.map((meal, mealIndex) => `

            <div class="card">

                <h3>${meal.name}</h3>

                ${meal.foods.map((food, foodIndex) => `

                    <div class="plan-food">

                        <span>${food.name}</span>

                        <div>
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value="${food.grams}"
                                aria-label="${food.name} grams"
                                data-meal-index="${mealIndex}"
                                data-food-index="${foodIndex}"
                            >
                            <small>g</small>
                        </div>

                    </div>

                `).join("")}

                <button class="primary-button"
                        disabled>
                    Log Meal — Coming Soon
                </button>

            </div>

        `).join("");

    document.querySelectorAll("[data-food-index]")
        .forEach(input => {

            input.addEventListener("change", () => {

                const mealIndex =
                    Number(input.dataset.mealIndex);

                const foodIndex =
                    Number(input.dataset.foodIndex);

                const grams = Math.max(
                    0,
                    Number(input.value) || 0
                );

                mealPlan[mealIndex]
                    .foods[foodIndex].grams = grams;

                input.value = grams;
            });

        });
}


const addOptions = [
    ["camera", "Scan Nutrition Label",
     "Take a photo of a food package"],

    ["scan-barcode", "Scan Barcode",
     "Find packaged foods"],

    ["pencil", "Manual Entry",
     "Enter nutrition information"],

    ["bookmark", "Saved Foods",
     "Access your food library"],

    ["utensils", "Saved Meals",
     "Log your favorite meals"],

    ["cooking-pot", "Recipe Calculator",
     "Calculate meal prep nutrition"]
];

const settingsOptions = [
    ["target", "Nutrition Goals",
     "Customize your daily targets"],

    ["scale", "Weight Goals",
     "Set your target weight"],

    ["book-open", "Food Library",
     "Manage saved foods"],

    ["droplets", "Water Tracking",
     "Manage hydration goals"],

    ["download", "Export Backup",
     "Save your personal data"],

    ["upload", "Restore Backup",
     "Import previous records"]
];

function renderOptions(containerId, options) {

    document.getElementById(containerId)
        .innerHTML = options.map(option => `

            <button class="option-card"
                    disabled>

                <div class="meal-icon">
                    <i data-lucide="${option[0]}"></i>
                </div>

                <div class="meal-info">
                    <h3>${option[1]}</h3>
                    <p>${option[2]}</p>
                </div>

                <i data-lucide="chevron-right"></i>

            </button>

        `).join("");
}


function renderCalendar() {

    const now = new Date();

    const year = now.getFullYear();
    const month = now.getMonth();

    const firstDay = new Date(
        year, month, 1
    ).getDay();

    const offset = (firstDay + 6) % 7;

    const daysInMonth = new Date(
        year, month + 1, 0
    ).getDate();

    const monthName = now.toLocaleDateString(
        "en-US",
        {
            month: "long",
            year: "numeric"
        }
    );

    let html = `
        <p class="muted">${monthName}</p>
        <div class="calendar-grid">
    `;

    const weekdays = [
        "M", "T", "W", "T", "F", "S", "S"
    ];

    for (const day of weekdays) {
        html += `
            <div class="calendar-label">
                ${day}
            </div>
        `;
    }

    for (let i = 0; i < offset; i++) {
        html += `
            <div class="calendar-day empty"></div>
        `;
    }

    for (let day = 1; day <= daysInMonth; day++) {

        const current =
            day === now.getDate()
                ? "current"
                : "";

        html += `
            <div class="calendar-day ${current}">
                ${day}
            </div>
        `;
    }

    html += "</div>";

    document.getElementById("calendar")
        .innerHTML = html;
}


async function initializeApp() {

    try {

        await openDatabase();

        await seedDatabase();

        renderDate();

        renderDashboard();

        renderMeals();

        renderMealPlan();

        renderCalendar();

        renderOptions("addOptions", addOptions);

        renderOptions(
            "settingsOptions",
            settingsOptions
        );

        if (window.lucide) {
            lucide.createIcons();
        }

        console.log("SmartBulk initialized successfully");

    } catch (error) {

        console.error(
            "SmartBulk initialization failed:",
            error
        );

        alert("Unable to initialize SmartBulk.");
    }
}

initializeApp();

initializeApp();
