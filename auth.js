/**
 * Firebase Authentication & Sync Manager
 * Orenstein AI - LinkedIn Architect
 */

const firebaseConfig = {
    apiKey: "SUA_API_KEY_AQUI",
    authDomain: "SEU_PROJETO.firebaseapp.com",
    projectId: "SEU_PROJETO",
    storageBucket: "SEU_PROJETO.appspot.com",
    messagingSenderId: "SEU_ID",
    appId: "SEU_APP_ID"
};

// Initialize Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();
const authObj = firebase.auth();

class AuthManager {
    constructor() {
        this.user = null;
        this.isLoginMode = true;
        this.init();
    }

    init() {
        authObj.onAuthStateChanged((user) => {
            this.user = user;
            this.updateUI();
            if (user) {
                app.loadFromCloud();
            }
        });

        document.getElementById('auth-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleAuth();
        });
    }

    showModal() {
        document.getElementById('auth-modal').classList.add('active');
    }

    hideModal() {
        document.getElementById('auth-modal').classList.remove('active');
    }

    toggleMode() {
        this.isLoginMode = !this.isLoginMode;
        document.getElementById('auth-title').innerText = this.isLoginMode ? 'Entrar na Nuvem' : 'Criar Conta';
        document.getElementById('btn-submit-auth').innerText = this.isLoginMode ? 'Entrar' : 'Cadastrar';
        document.getElementById('btn-toggle-auth').innerText = this.isLoginMode ? 'Criar Conta' : 'Já tenho conta';
    }

    async handleAuth() {
        const email = document.getElementById('auth-email').value;
        const password = document.getElementById('auth-password').value;

        try {
            if (this.isLoginMode) {
                await authObj.signInWithEmailAndPassword(email, password);
                app.showNotification('Login realizado com sucesso!');
            } else {
                await authObj.createUserWithEmailAndPassword(email, password);
                app.showNotification('Conta criada com sucesso!');
            }
            this.hideModal();
        } catch (error) {
            console.error(error);
            app.showNotification('Erro na autenticação: ' + error.message, 'error');
        }
    }

    async logout() {
        await authObj.signOut();
        app.posts = []; // Limpa posts da memória
        localStorage.removeItem('oren_linkedin_posts'); // Limpa cache local
        location.reload();
    }

    updateUI() {
        const loginBtn = document.getElementById('btn-login');
        const userProfile = document.getElementById('user-profile');
        const emailDisplay = document.getElementById('user-email');

        if (this.user) {
            loginBtn.style.display = 'none';
            userProfile.style.display = 'block';
            emailDisplay.innerText = this.user.email;
        } else {
            loginBtn.style.display = 'flex';
            userProfile.style.display = 'none';
        }
    }
}

const auth = new AuthManager();
window.auth = auth;
