const STORAGE_KEY = "school-hustle-data";
const defaultData = {
	items: [
		{ id: "item-1", name: "Snack Pack", price: 2.5 },
		{ id: "item-2", name: "Drink", price: 1.75 },
		{ id: "item-3", name: "Candy Bar", price: 1.25 }
	],
	accounts: []
};

const state = loadState();
const db = window.firebase?.firestore ? window.firebase.firestore() : null;
const remoteEnabled = !!db;
if (remoteEnabled) {
	console.log("Firebase project:", firebase.app().options.projectId, "Firestore enabled");
} else {
	console.warn("Firestore is not available. Check Firebase SDK loading.");
}
const CREDENTIALS_DOC = "settings/credentials";
let remoteCredentials = null;
let remoteSyncInitialized = false;
let selectedProfileId = null;

const tabButtons = document.querySelectorAll("nav button[data-tab]");
const tabPanels = document.querySelectorAll(".tab-panel");
const itemSelect = document.getElementById("item-select");
const itemQty = document.getElementById("item-qty");
const adjustmentType = document.getElementById("adjustment-type");
const adjustmentValue = document.getElementById("adjustment-value");
const baseAmountEl = document.getElementById("base-amount");
const adjustmentDisplay = document.getElementById("adjustment-display");
const totalAmountEl = document.getElementById("total-amount");
const payNowButton = document.getElementById("pay-now");
const payLaterButton = document.getElementById("pay-later");
const accountsTable = document.getElementById("accounts-table");
const itemsTable = document.getElementById("items-table");
const profileCard = document.getElementById("profile-card");
const profileTitle = document.getElementById("profile-title");
const profileName = document.getElementById("profile-name");
const profileDebt = document.getElementById("profile-debt");
const profilePaid = document.getElementById("profile-paid");
const profilePurchases = document.getElementById("profile-purchases");
const saveProfileButton = document.getElementById("save-profile");
const closeProfileButton = document.getElementById("close-profile");
const accountSearch = document.getElementById("account-search");
const statAccounts = document.getElementById("stat-accounts");
const statDebt = document.getElementById("stat-debt");
const statPaid = document.getElementById("stat-paid");
const purchaseForm = document.getElementById("purchase-form");
const itemForm = document.getElementById("item-form");
const loginScreen = document.getElementById("login-screen");
const loginForm = document.getElementById("login-form");
const loginUsername = document.getElementById("login-username");
const loginPassword = document.getElementById("login-password");
const loginError = document.getElementById("login-error");
const logoutButton = document.getElementById("logout-button");
const appShell = document.getElementById("app-shell");
const LOGIN_KEY = "school-hustle-logged-in";
const CREDENTIALS_KEY = "school-hustle-credentials";
const credentialsForm = document.getElementById("credentials-form");
const currentUsername = document.getElementById("current-username");
const newUsername = document.getElementById("new-username");
const newPassword = document.getElementById("new-password");
const confirmPassword = document.getElementById("confirm-password");
const resetDataBtn = document.getElementById("reset-data");
const deleteAccountBtn = document.getElementById("delete-account");

init();

function init() {
	initRemoteSync();
	renderTabs();
	renderItemOptions();
	renderItemsTable();
	renderAccountsTable();
	updateTotals();
	updateAmountDisplay();

	tabButtons.forEach(button => button.addEventListener("click", switchTab));
	itemSelect.addEventListener("change", updateAmountDisplay);
	itemQty.addEventListener("input", updateAmountDisplay);
	adjustmentType.addEventListener("change", updateAmountDisplay);
	adjustmentValue.addEventListener("input", updateAmountDisplay);
	payNowButton.addEventListener("click", () => submitPurchase(true));
	payLaterButton.addEventListener("click", () => submitPurchase(false));
	itemForm.addEventListener("submit", handleItemCreate);
	accountSearch.addEventListener("input", renderAccountsTable);
	saveProfileButton.addEventListener("click", saveProfileDebt);
	closeProfileButton.addEventListener("click", hideProfileCard);
	loginForm.addEventListener("submit", handleLogin);
	logoutButton.addEventListener("click", handleLogout);
	if (credentialsForm) credentialsForm.addEventListener("submit", handleChangeCredentials);
	if (resetDataBtn) resetDataBtn.addEventListener("click", handleResetData);
	if (deleteAccountBtn) deleteAccountBtn.addEventListener("click", handleDeleteCurrentAccount);
	if (isLoggedIn()) {
		showApp();
	} else {
		showLogin();
	}
}

function isLoggedIn() {
	return sessionStorage.getItem(LOGIN_KEY) === "true";
}

function showLogin() {
	loginScreen.classList.remove("hidden");
	appShell.classList.add("hidden");
	loginError.classList.add("hidden");
}

function showApp() {
	loginScreen.classList.add("hidden");
	appShell.classList.remove("hidden");
	populateCredentialsForm();
}

function handleLogin(event) {
	event.preventDefault();
	const username = loginUsername.value.trim();
	const password = loginPassword.value.trim();

	if (!username || !password) {
		loginError.textContent = "Enter your username and password.";
		loginError.classList.remove("hidden");
		return;
	}

	if (!validateCredentials(username, password)) {
		loginError.textContent = "Invalid username or password.";
		loginError.classList.remove("hidden");
		return;
	}

	sessionStorage.setItem(LOGIN_KEY, "true");
	loginError.classList.add("hidden");
	showApp();
}

function handleLogout() {
	sessionStorage.removeItem(LOGIN_KEY);
	showLogin();
	loginUsername.value = "";
	loginPassword.value = "";
}

function getStoredCredentials() {
	try {
		const raw = localStorage.getItem(CREDENTIALS_KEY);
		return raw ? JSON.parse(raw) : null;
	} catch (e) {
		return null;
	}
}

function setStoredCredentials(creds) {
	localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(creds));
}

function validateCredentials(username, password) {
	const creds = getCurrentCredentials();
	if (!creds) return false;
	return creds.username === username && creds.password === password;
}

function isValidCredentials(creds) {
	return creds && typeof creds.username === "string" && creds.username.length > 0 && typeof creds.password === "string" && creds.password.length > 0;
}

function getCurrentCredentials() {
	if (isValidCredentials(remoteCredentials)) return remoteCredentials;
	const stored = getStoredCredentials();
	if (isValidCredentials(stored)) return stored;
	const defaultCreds = { username: "admin", password: "password" };
	setStoredCredentials(defaultCreds);
	return defaultCreds;
}

function populateCredentialsForm() {
	const creds = getCurrentCredentials();
	if (currentUsername) currentUsername.value = creds.username;
}

function handleChangeCredentials(e) {
	e.preventDefault();
	const nu = newUsername.value.trim();
	const np = newPassword.value;
	const cp = confirmPassword.value;
	if (!nu && !np) {
		alert("Enter a new username or password to change.");
		return;
	}
	if (np && np !== cp) {
		alert("Passwords do not match.");
		return;
	}

	const creds = getStoredCredentials() || { username: "admin", password: "password" };
	if (nu) creds.username = nu;
	if (np) creds.password = np;
	setStoredCredentials(creds);
	if (remoteEnabled) {
		saveCredentialsRemote(creds);
	}
	populateCredentialsForm();
	newUsername.value = "";
	newPassword.value = "";
	confirmPassword.value = "";
	alert('Credentials updated. You will be logged out.');
	handleLogout();
}

async function handleResetData() {
	if (!confirm('Reset all items and accounts to defaults? This cannot be undone.')) return;
	localStorage.removeItem(STORAGE_KEY);
	localStorage.removeItem(CREDENTIALS_KEY);
	await resetRemoteData();
	location.reload();
}

function handleDeleteCurrentAccount() {
	if (!selectedProfileId) return alert('No account selected.');
	if (!confirm('Delete this account and all its purchases?')) return;
	deleteAccount(selectedProfileId);
	hideProfileCard();
}

function loadState() {
	const stored = localStorage.getItem(STORAGE_KEY);
	if (!stored) {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
		return structuredClone(defaultData);
	}
	try {
		return JSON.parse(stored);
	} catch (err) {
		console.error("Invalid saved state, resetting.", err);
		localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
		return structuredClone(defaultData);
	}
}

function saveState() {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function saveCredentialsRemote(creds) {
	if (!remoteEnabled) return Promise.resolve();
	return db.doc(CREDENTIALS_DOC).set(creds).catch(err => console.warn("Failed to save credentials to Firebase:", err));
}

function initRemoteSync() {
	if (!remoteEnabled || remoteSyncInitialized) return;
	remoteSyncInitialized = true;

	const itemsRef = db.collection("items");
	const accountsRef = db.collection("accounts");
	const credsRef = db.doc(CREDENTIALS_DOC);
	let itemsLoaded = false;
	let accountsLoaded = false;
	let credsLoaded = false;

	credsRef.onSnapshot(snapshot => {
		if (snapshot.exists) {
			const remoteData = snapshot.data();
			if (isValidCredentials(remoteData)) {
				remoteCredentials = remoteData;
				setStoredCredentials(remoteCredentials);
				populateCredentialsForm();
			} else {
				const localCreds = getStoredCredentials() || { username: "admin", password: "password" };
				remoteCredentials = localCreds;
				setStoredCredentials(localCreds);
				credsRef.set(localCreds).catch(err => console.warn("Failed to initialize remote credentials:", err));
				populateCredentialsForm();
			}
		} else {
			const localCreds = getStoredCredentials() || { username: "admin", password: "password" };
			remoteCredentials = localCreds;
			setStoredCredentials(localCreds);
			credsRef.set(localCreds).catch(err => console.warn("Failed to initialize remote credentials:", err));
			populateCredentialsForm();
		}
		credsLoaded = true;
	}, error => {
		console.warn("Firebase credentials sync failed:", error);
		if (!remoteCredentials) {
			remoteCredentials = getStoredCredentials() || { username: "admin", password: "password" };
		}
	});

	itemsRef.onSnapshot(snapshot => {
		const items = [];
		snapshot.forEach(doc => items.push(doc.data()));
		if (items.length || itemsLoaded) {
			state.items = items;
			saveState();
			renderItemOptions();
			renderItemsTable();
			updateAmountDisplay();
		} else if (state.items.length) {
			state.items.forEach(item => saveItemRemote(item));
		}
		itemsLoaded = true;
	}, error => console.warn("Firebase items sync failed:", error));

	accountsRef.onSnapshot(snapshot => {
		const accounts = [];
		snapshot.forEach(doc => accounts.push(doc.data()));
		if (accounts.length || accountsLoaded) {
			state.accounts = accounts;
			saveState();
			renderAccountsTable();
			updateTotals();
		} else if (state.accounts.length) {
			state.accounts.forEach(account => saveAccountRemote(account));
		}
		accountsLoaded = true;
	}, error => console.warn("Firebase accounts sync failed:", error));
}

function saveItemRemote(item) {
	if (!remoteEnabled) return Promise.resolve();
	return db.collection("items").doc(item.id).set(item).catch(err => console.warn("Failed to save item to Firebase:", err));
}

function deleteItemRemote(itemId) {
	if (!remoteEnabled) return Promise.resolve();
	return db.collection("items").doc(itemId).delete().catch(err => console.warn("Failed to delete item from Firebase:", err));
}

function saveAccountRemote(account) {
	if (!remoteEnabled) return Promise.resolve();
	return db.collection("accounts").doc(account.id).set(account).catch(err => console.warn("Failed to save account to Firebase:", err));
}

function deleteAccountRemote(accountId) {
	if (!remoteEnabled) return Promise.resolve();
	return db.collection("accounts").doc(accountId).delete().catch(err => console.warn("Failed to delete account from Firebase:", err));
}

async function resetRemoteData() {
	if (!remoteEnabled) return;
	try {
		const batch = db.batch();
		const itemSnapshot = await db.collection("items").get();
		const accountSnapshot = await db.collection("accounts").get();
		itemSnapshot.forEach(doc => batch.delete(doc.ref));
		accountSnapshot.forEach(doc => batch.delete(doc.ref));
		await batch.commit();
	} catch (err) {
		console.warn("Failed to reset Firebase data:", err);
	}
}

function switchTab(event) {
	const tab = event.currentTarget.dataset.tab;
	tabButtons.forEach(button => button.classList.toggle("active", button.dataset.tab === tab));
	tabPanels.forEach(panel => panel.classList.toggle("active", panel.id === tab));
}

function renderTabs() {
	tabPanels.forEach(panel => panel.classList.remove("active"));
	document.querySelector("#dashboard").classList.add("active");
}

function renderItemOptions() {
	itemSelect.innerHTML = "";
	state.items.forEach(item => {
		const option = document.createElement("option");
		option.value = item.id;
		option.textContent = `${item.name} ($${item.price.toFixed(2)})`;
		itemSelect.appendChild(option);
	});
	if (!state.items.length) {
		const option = document.createElement("option");
		option.value = "";
		option.textContent = "No items available";
		itemSelect.appendChild(option);
	}
}

function updateAmountDisplay() {
	const item = getSelectedItem();
	const qty = Math.max(1, Number(itemQty.value) || 1);
	const base = item ? item.price * qty : 0;
	const adjust = Number(adjustmentValue.value) || 0;
	const type = adjustmentType.value;
	let adjustment = 0;

	if (type === "fee") {
		adjustment = adjust;
	} else if (type === "discount") {
		adjustment = -adjust;
	}

	const total = Math.max(0, base + adjustment);
	baseAmountEl.textContent = `$${base.toFixed(2)}`;
	adjustmentDisplay.textContent = `${adjustment >= 0 ? "$" : "-$"}${Math.abs(adjustment).toFixed(2)}`;
	totalAmountEl.textContent = `$${total.toFixed(2)}`;
}

function getSelectedItem() {
	return state.items.find(item => item.id === itemSelect.value) || state.items[0] || null;
}

function submitPurchase(isPaid) {
	const firstName = document.getElementById("first-name").value.trim();
	const lastName = document.getElementById("last-name").value.trim();
	const item = getSelectedItem();
	const qty = Math.max(1, Number(itemQty.value) || 1);
	const adjustValue = Number(adjustmentValue.value) || 0;
	const adjustType = adjustmentType.value;

	if (!firstName || !lastName || !item) {
		alert("Please fill in the name and select an item before submitting.");
		return;
	}

	const fullName = `${firstName} ${lastName}`;
	let adjustment = 0;
	let adjustmentLabel = "None";

	if (adjustType === "fee") {
		adjustment = adjustValue;
		adjustmentLabel = "Fee";
	}
	if (adjustType === "discount") {
		adjustment = -adjustValue;
		adjustmentLabel = "Discount";
	}

	const base = item.price * qty;
	const total = Math.max(0, base + adjustment);
	const account = findOrCreateAccount(firstName, lastName);

	account.purchases.unshift({
		id: `purchase-${Date.now()}`,
		createdAt: new Date().toISOString(),
		itemName: item.name,
		price: item.price,
		quantity: qty,
		adjustmentLabel,
		adjustment: adjustment,
		total: total,
		paid: isPaid
	});

	if (isPaid) {
		account.totalPaid += total;
	} else {
		account.debt += total;
	}

	saveState();
	saveAccountRemote(account);
	renderAccountsTable();
	updateTotals();
	purchaseForm.reset();
	adjustmentType.value = "none";
	adjustmentValue.value = 0;
	updateAmountDisplay();
	alert(`Purchase added for ${fullName} as ${isPaid ? "Paid" : "Pay Later"}.`);
}

function findOrCreateAccount(firstName, lastName) {
	const normalizedName = `${firstName.trim()} ${lastName.trim()}`;
	let account = state.accounts.find(acc => acc.name.toLowerCase() === normalizedName.toLowerCase());
	if (!account) {
		account = {
			id: `account-${Date.now()}-${Math.random().toString(16).slice(2)}`,
			name: normalizedName,
			debt: 0,
			totalPaid: 0,
			purchases: []
		};
		state.accounts.push(account);
	}
	return account;
}

function renderAccountsTable() {
	const filter = accountSearch.value.trim().toLowerCase();
	accountsTable.innerHTML = "";

	const visibleAccounts = state.accounts
		.filter(acc => acc.name.toLowerCase().includes(filter))
		.sort((a, b) => b.debt - a.debt);

	visibleAccounts.forEach(account => {
		const row = document.createElement("tr");
		row.classList.add("account-row");
		row.addEventListener("click", () => openProfile(account.id));

		const nameCell = document.createElement("td");
		nameCell.textContent = account.name;

		const debtCell = document.createElement("td");
		debtCell.textContent = `$${account.debt.toFixed(2)}`;
		debtCell.className = account.debt > 0 ? "badge-negative" : account.debt < 0 ? "badge-positive" : "";

		const paidCell = document.createElement("td");
		paidCell.textContent = `$${account.totalPaid.toFixed(2)}`;

		const purchasesCell = document.createElement("td");
		purchasesCell.textContent = account.purchases.length;

		const actionsCell = document.createElement("td");
		const delBtn = document.createElement("button");
		delBtn.textContent = "Delete";
		delBtn.className = "secondary";
		delBtn.addEventListener("click", (ev) => {
			ev.stopPropagation();
			if (!confirm(`Delete account ${account.name}?`)) return;
			deleteAccount(account.id);
		});
		actionsCell.appendChild(delBtn);

		row.append(nameCell, debtCell, paidCell, purchasesCell, actionsCell);
		accountsTable.appendChild(row);
	});
}

function renderItemsTable() {
	itemsTable.innerHTML = "";
	state.items.forEach(item => {
		const row = document.createElement("tr");
		const nameCell = document.createElement("td");
		nameCell.textContent = item.name;
		const priceCell = document.createElement("td");
		priceCell.textContent = `$${item.price.toFixed(2)}`;
		const actionsCell = document.createElement("td");
		const editButton = document.createElement("button");
		editButton.textContent = "Edit Price";
		editButton.className = "secondary";
		editButton.addEventListener("click", () => editItemPrice(item.id));
		const removeButton = document.createElement("button");
		removeButton.textContent = "Remove";
		removeButton.className = "secondary";
		removeButton.addEventListener("click", () => removeItem(item.id));
		actionsCell.append(editButton, removeButton);
		row.append(nameCell, priceCell, actionsCell);
		itemsTable.appendChild(row);
	});
}

function handleItemCreate(event) {
	event.preventDefault();
	const nameField = document.getElementById("new-item-name");
	const priceField = document.getElementById("new-item-price");
	const name = nameField.value.trim();
	const price = Number(priceField.value) || 0;

	if (!name || price <= 0) {
		alert("Enter a valid item name and price.");
		return;
	}

	const newItem = {
		id: `item-${Date.now()}-${Math.random().toString(16).slice(2)}`,
		name,
		price
	};

	state.items.push(newItem);
	saveState();
	saveItemRemote(newItem);
	nameField.value = "";
	priceField.value = "";
	renderItemOptions();
	renderItemsTable();
	updateAmountDisplay();
}

function removeItem(itemId) {
	state.items = state.items.filter(item => item.id !== itemId);
	saveState();
	deleteItemRemote(itemId);
	renderItemOptions();
	renderItemsTable();
	updateAmountDisplay();
}

function editItemPrice(itemId) {
	const item = state.items.find(i => i.id === itemId);
	if (!item) return;
	const rawValue = prompt(`Enter a new price for ${item.name}:`, item.price.toFixed(2));
	if (rawValue === null) return;
	const newPrice = Number(rawValue);
	if (Number.isNaN(newPrice) || newPrice < 0) {
		alert("Enter a valid non-negative price.");
		return;
	}
	item.price = Number(newPrice.toFixed(2));
	saveState();
	saveItemRemote(item);
	renderItemOptions();
	renderItemsTable();
	updateAmountDisplay();
}

function deleteAccount(accountId) {
	const before = state.accounts.length;
	state.accounts = state.accounts.filter(a => a.id !== accountId);
	if (state.accounts.length !== before) {
		saveState();
		deleteAccountRemote(accountId);
		renderAccountsTable();
		updateTotals();
	}
}

function updateTotals() {
	const totalDebt = state.accounts.reduce((sum, account) => sum + account.debt, 0);
	const totalPaid = state.accounts.reduce((sum, account) => sum + account.totalPaid, 0);
	statAccounts.textContent = state.accounts.length;
	statDebt.textContent = `$${totalDebt.toFixed(2)}`;
	statPaid.textContent = `$${totalPaid.toFixed(2)}`;
}

function openProfile(accountId) {
	selectedProfileId = accountId;
	const account = state.accounts.find(acc => acc.id === accountId);
	if (!account) {
		return;
	}

	profileTitle.textContent = `Profile: ${account.name}`;
	profileName.value = account.name;
	profileDebt.value = account.debt.toFixed(2);
	profilePaid.value = account.totalPaid.toFixed(2);
	profilePurchases.innerHTML = "";

	account.purchases.forEach(purchase => {
		const row = document.createElement("tr");
		const dateCell = document.createElement("td");
		dateCell.textContent = new Date(purchase.createdAt).toLocaleDateString();
		const itemCell = document.createElement("td");
		itemCell.textContent = `${purchase.itemName} ${purchase.adjustmentLabel !== "None" ? `(${purchase.adjustmentLabel})` : ""}`;
		const qtyCell = document.createElement("td");
		qtyCell.textContent = purchase.quantity;
		const amountCell = document.createElement("td");
		amountCell.textContent = `$${purchase.total.toFixed(2)}`;
		const statusCell = document.createElement("td");
		statusCell.textContent = purchase.paid ? "Paid" : "Debt";
		row.append(dateCell, itemCell, qtyCell, amountCell, statusCell);
		profilePurchases.appendChild(row);
	});

	profileCard.classList.remove("hidden");
	document.querySelector("#accounts").scrollIntoView({ behavior: "smooth" });
}

function hideProfileCard() {
	selectedProfileId = null;
	profileCard.classList.add("hidden");
}

function saveProfileDebt() {
	if (!selectedProfileId) return;
	const account = state.accounts.find(acc => acc.id === selectedProfileId);
	if (!account) return;
	account.debt = Number(profileDebt.value) || 0;
	account.totalPaid = Number(profilePaid.value) || 0;
	saveState();
	saveAccountRemote(account);
	renderAccountsTable();
	updateTotals();
	alert("Account values updated.");
}


