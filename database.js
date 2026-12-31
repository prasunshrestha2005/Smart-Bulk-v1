
const DB_NAME = "SmartBulkDB";
const DB_VERSION = 1;

let db;

function openDatabase() {

    return new Promise((resolve, reject) => {

        const request = indexedDB.open(
            DB_NAME,
            DB_VERSION
        );

        request.onupgradeneeded = event => {

            const database = event.target.result;

            const stores = [
                "foods",
                "meals",
                "logs",
                "plans",
                "weights",
                "settings",
                "recipes",
                "water",
                "photos",
                "dailyGoals"
            ];

            for (const store of stores) {

                if (!database.objectStoreNames.contains(store)) {

                    database.createObjectStore(
                        store,
                        { keyPath: "id" }
                    );

                }
            }
        };

        request.onsuccess = event => {

            db = event.target.result;

            console.log("SmartBulk database connected");

            resolve(db);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


function saveRecord(storeName, data) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName,
            "readwrite"
        );

        const store =
            transaction.objectStore(storeName);

        const request = store.put(data);

        transaction.oncomplete = () => {
            resolve(request.result);
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(transaction.error);
        };
    });
}


function getRecord(storeName, id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName,
            "readonly"
        );

        const store =
            transaction.objectStore(storeName);

        const request = store.get(id);

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


function getAllRecords(storeName) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName,
            "readonly"
        );

        const store =
            transaction.objectStore(storeName);

        const request = store.getAll();

        request.onsuccess = () => {
            resolve(request.result);
        };

        request.onerror = () => {
            reject(request.error);
        };
    });
}


function deleteRecord(storeName, id) {

    return new Promise((resolve, reject) => {

        const transaction = db.transaction(
            storeName,
            "readwrite"
        );

        const store =
            transaction.objectStore(storeName);

        store.delete(id);

        transaction.oncomplete = () => {
            resolve();
        };

        transaction.onerror = () => {
            reject(transaction.error);
        };

        transaction.onabort = () => {
            reject(transaction.error);
        };
    });
}
