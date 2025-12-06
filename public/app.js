// --- CONFIGURATION ---
const firebaseConfig = {
  apiKey: "AIzaSyBSHXSE69xRQOHpF_abyEf4UULo12_uKQc",
  authDomain: "mm-onlinestore.firebaseapp.com",
  projectId: "mm-onlinestore",
  storageBucket: "mm-onlinestore.firebasestorage.app",
  messagingSenderId: "323041277758",
  appId: "1:323041277758:web:06194cde818bde547e1e6f",
  measurementId: "G-Y57826SGSJ",
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// --- PRODUCTS DATA (သင့် App များ) ---
const PRODUCTS = [
  {
    id: "uslife",
    name: "US Life Guide",
    desc: "အမေရိကန်ရောက် မြန်မာများအတွက် ဘဝနေထိုင်မှုလက်စွဲနှင့် ဘတ်ဂျက်စာရင်း။",
    price: 35.0,
    link: "https://uslife.pannaedu.org",
    image:
      "https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=500&q=60", // Or your local img path
  },
  {
    id: "dockeeper",
    name: "DocKeeper Pro",
    desc: "အရေးကြီး စာရွက်စာတမ်းများကို Cloud တွင် လုံခြုံစွာ သိမ်းဆည်းပါ။",
    price: 10.0,
    link: "https://dockeeper.pannaedu.org",
    image:
      "https://images.unsplash.com/photo-1586281380349-632531db7ed4?auto=format&fit=crop&w=500&q=60",
  },
  {
    id: "mmkyar",
    name: "Myanmar Kyar (Dam)",
    desc: "ရိုးရာ မြန်မာကျားကစားနည်း။ သူငယ်ချင်းများနှင့် အွန်လိုင်းကစားပါ။",
    price: 5.0,
    link: "https://mmkyar.pannaedu.org",
    image:
      "https://images.unsplash.com/photo-1611195974226-a6a9be9dd763?auto=format&fit=crop&w=500&q=60",
  },
];

let currentUser = null;
let userPurchases = {}; // { uslife: true, dockeeper: false }

// --- AUTHENTICATION ---
function signIn() {
  const provider = new firebase.auth.GoogleAuthProvider();
  auth.signInWithPopup(provider).catch((err) => alert(err.message));
}

function logout() {
  auth.signOut().then(() => location.reload());
}

auth.onAuthStateChanged(async (user) => {
  if (user) {
    // --- LOGIN ဝင်ပြီးသောအခါ ---
    console.log("Store User:", user.email);
    currentUser = user;

    // 1. Header UI ပြောင်းမယ် (Login ခလုတ်ဖျောက်, Profile ပြ)
    document.getElementById("authBtnArea").style.display = "none";
    document.getElementById("userProfile").style.display = "flex";
    
    // Profile ပုံမရှိရင် Default ပုံထည့်မယ်
    document.getElementById("userPhoto").src = user.photoURL || "https://cdn-icons-png.flaticon.com/512/149/149071.png";
    document.getElementById("userName").textContent = user.displayName || "Customer";

    // 2. ဝယ်ထားတဲ့ စာရင်းတွေကို Database ကနေ ဆွဲမယ်
    await loadPurchases();

  } else {
    // --- LOGOUT ဖြစ်နေသောအခါ (သို့) ဧည့်သည် ---
    console.log("Guest User");
    currentUser = null;
    userPurchases = {}; // ဝယ်ထားတာတွေ Reset လုပ်

    // 1. Header UI ပြန်ပြောင်းမယ် (Profile ဖျောက်, Login ခလုတ်ပြ)
    document.getElementById("authBtnArea").style.display = "block";
    document.getElementById("userProfile").style.display = "none";

    // 2. Products တွေကို ပြမယ် (ခလုတ်တွေက "Login to Buy" ဖြစ်နေမယ်)
    renderProducts(); 
  }
});

// --- LOAD PURCHASES ---
async function loadPurchases() {
  if (!currentUser) return;

  const doc = await db.collection("users").doc(currentUser.email).get();
  if (doc.exists) {
    userPurchases = doc.data().purchased_apps || {};
  } else {
    // Init user if not exists
    await db.collection("users").doc(currentUser.email).set({
      created: new Date().toISOString(),
      purchased_apps: {},
    });
  }
  renderProducts();
}

// --- RENDER PRODUCTS ---
function renderProducts() {
  const grid = document.getElementById("productGrid");
  grid.innerHTML = "";

  PRODUCTS.forEach((product) => {
    const isPurchased = userPurchases[product.id] === true;

    let actionBtn = "";
    if (!currentUser) {
      actionBtn = `<button class="btn-buy" onclick="signIn()">Login to Buy</button>`;
    } else if (isPurchased) {
      actionBtn = `<a href="${product.link}" class="btn-launch" target="_blank"><i class="fas fa-rocket"></i> Open App</a>`;
    } else {
      actionBtn = `<button class="btn-buy" onclick="openCheckout('${product.id}')">Buy Now</button>`;
    }

    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
            <div class="card-img">
                <img src="${product.image}" alt="${product.name}">
            </div>
            <div class="card-body">
                <h3 class="card-title">${product.name}</h3>
                <p class="card-desc">${product.desc}</p>
                <div class="card-footer">
                    <span class="price">$${product.price}</span>
                    ${actionBtn}
                </div>
            </div>
        `;
    grid.appendChild(card);
  });
}

// --- CHECKOUT LOGIC ---
let selectedProduct = null;

function openCheckout(productId) {
  selectedProduct = PRODUCTS.find((p) => p.id === productId);
  document.getElementById("paymentModal").style.display = "flex";
  document.getElementById(
    "checkoutItem"
  ).textContent = `${selectedProduct.name} - $${selectedProduct.price}`;
  document.getElementById("paypal-button-container").innerHTML = "";

  // Render PayPal
  paypal
    .Buttons({
      createOrder: function (data, actions) {
        return actions.order.create({
          purchase_units: [
            {
              amount: { value: selectedProduct.price.toString() },
              description: `App Purchase: ${selectedProduct.name}`,
            },
          ],
        });
      },
      onApprove: function (data, actions) {
        return actions.order.capture().then(function (details) {
          activateProduct(selectedProduct.id);
        });
      },
      onError: function (err) {
        alert("Payment Error: " + err);
      },
    })
    .render("#paypal-button-container");
}

function closeModal() {
  document.getElementById("paymentModal").style.display = "none";
}

// --- ACTIVATION ---
async function activateProduct(appId) {
  try {
    const userRef = db.collection("users").doc(currentUser.email);

    // Create update object: { "purchased_apps.uslife": true }
    let updateData = {};
    updateData[`purchased_apps.${appId}`] = true;

    await userRef.update(updateData);

    alert("Purchase Successful! ✅\nYou can now access the app.");
    closeModal();
    loadPurchases(); // Refresh UI
  } catch (error) {
    console.error(error);
    alert(
      "Database Error: Payment received but activation failed. Contact admin."
    );
  }
}
