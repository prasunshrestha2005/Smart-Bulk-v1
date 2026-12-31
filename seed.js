
const defaultFoods = [

    {
        id: "white-rice",
        name: "Cooked White Rice",
        servingGrams: 100,
        calories: 130,
        protein: 2.7,
        carbs: 28.2,
        fat: 0.3,
        sodium: 1,
        sugar: 0.1,
        fiber: 0.4
    },

    {
        id: "chicken-breast",
        name: "Cooked Chicken Breast",
        servingGrams: 100,
        calories: 165,
        protein: 31,
        carbs: 0,
        fat: 3.6,
        sodium: 74,
        sugar: 0,
        fiber: 0
    },

    {
        id: "lentil-soup",
        name: "Lentil Soup",
        servingGrams: 100,
        calories: 80,
        protein: 5,
        carbs: 12,
        fat: 1.5,
        sodium: 200,
        sugar: 1.5,
        fiber: 4
    },

    {
        id: "egg",
        name: "Boiled Egg",
        servingGrams: 100,
        calories: 155,
        protein: 12.6,
        carbs: 1.1,
        fat: 10.6,
        sodium: 124,
        sugar: 1.1,
        fiber: 0
    },

    {
        id: "white-bread",
        name: "White Bread",
        servingGrams: 100,
        calories: 266,
        protein: 8.9,
        carbs: 49,
        fat: 3.3,
        sodium: 490,
        sugar: 5.7,
        fiber: 2.7
    },

    {
        id: "peanut-butter",
        name: "Peanut Butter",
        servingGrams: 100,
        calories: 588,
        protein: 25,
        carbs: 20,
        fat: 50,
        sodium: 400,
        sugar: 9,
        fiber: 6
    },

    {
        id: "broccoli",
        name: "Cooked Broccoli",
        servingGrams: 100,
        calories: 35,
        protein: 2.4,
        carbs: 7.2,
        fat: 0.4,
        sodium: 41,
        sugar: 1.4,
        fiber: 3.3
    },

    {
        id: "banana",
        name: "Banana",
        servingGrams: 100,
        calories: 89,
        protein: 1.1,
        carbs: 22.8,
        fat: 0.3,
        sodium: 1,
        sugar: 12.2,
        fiber: 2.6
    }

];

const defaultSettings = {

    id: "user-settings",

    mode: "bulk",

    calories: 3000,
    protein: 140,
    carbs: 400,
    fat: 93,

    sodium: 2300,
    sugar: null,
    fiber: 30,

    startingWeight: null,
    targetWeight: 75,

    weightUnit: "kg",

    theme: "dark"
};


const defaultPlan = {

    id: "bulking-plan",

    name: "My Bulking Plan",

    meals: [

        {
            name: "Breakfast",
            foods: [
                { foodId: "egg", grams: 150 },
                { foodId: "white-bread", grams: 60 },
                { foodId: "peanut-butter", grams: 32 }
            ]
        },

        {
            name: "Lunch",
            foods: [
                { foodId: "white-rice", grams: 300 },
                { foodId: "chicken-breast", grams: 200 },
                { foodId: "lentil-soup", grams: 150 },
                { foodId: "broccoli", grams: 100 }
            ]
        },

        {
            name: "Dinner",
            foods: [
                { foodId: "white-rice", grams: 300 },
                { foodId: "chicken-breast", grams: 200 },
                { foodId: "lentil-soup", grams: 150 }
            ]
        },

        {
            name: "Snacks",
            foods: [
                { foodId: "banana", grams: 120 },
                { foodId: "peanut-butter", grams: 32 }
            ]
        }

    ]
};


async function seedDatabase() {

    const initialized = await getRecord(
        "settings",
        "database-initialized"
    );

    if (initialized) return;

    for (const food of defaultFoods) {

        const existing = await getRecord(
            "foods",
            food.id
        );

        if (!existing) {
            await saveRecord("foods", food);
        }
    }

    if (!await getRecord("settings", defaultSettings.id)) {
        await saveRecord(
            "settings",
            defaultSettings
        );
    }

    if (!await getRecord("plans", defaultPlan.id)) {
        await saveRecord(
            "plans",
            defaultPlan
        );
    }

    await saveRecord("settings", {
        id: "database-initialized",
        value: true
    });

    console.log("Default SmartBulk data created");
}
