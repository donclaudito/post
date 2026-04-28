/**
 * LinkedIn Post Manager - Logic Engine
 * Focado em persistência via localStorage e integração com o pipeline de scraping.
 */

class PostManager {
    constructor() {
        this.posts = JSON.parse(localStorage.getItem('oren_linkedin_posts')) || [];
        this.init();
    }

    init() {
        this.renderPosts();
        this.setupEventListeners();
        this.updateStats();
        this.checkForScrapedData();
    }

    setupEventListeners() {
        document.getElementById('post-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.savePost();
        });

        document.getElementById('search-input').addEventListener('input', (e) => {
            this.filterPosts(e.target.value);
        });

        document.getElementById('btn-new').addEventListener('click', () => {
            this.openModal();
        });
    }

    async checkForScrapedData() {
        try {
            // Tenta carregar o JSON gerado pelo Python
            const response = await fetch('scraped_posts.json');
            if (response.ok) {
                const scrapedData = await response.json();
                console.log('Dados do scraper detectados:', scrapedData);
                // Notifica o usuário ou integra automaticamente
                // Para este MVP, vamos apenas sugerir no console ou carregar se vazio
                if (this.posts.length === 0) {
                    this.posts = scrapedData.map(p => ({
                        id: Date.now() + Math.random(),
                        title: p.title,
                        content: `${p.title}\n\n${p.content_preview}\n\n#coding #tech #linkedin`,
                        tags: p.tags.join(', '),
                        date: p.date_scraped,
                        isScraped: true
                    }));
                    this.saveToStorage();
                    this.renderPosts();
                }
            }
        } catch (e) {
            console.log('Aguardando execução do scraper Python para novos dados.');
        }
    }

    openModal(post = null) {
        const modal = document.getElementById('post-modal');
        const titleInput = document.getElementById('title');
        const contentInput = document.getElementById('content');
        const tagsInput = document.getElementById('tags');
        const idInput = document.getElementById('post-id');
        const modalTitle = document.getElementById('modal-title');

        if (post) {
            modalTitle.innerText = 'Editar Post';
            titleInput.value = post.title;
            contentInput.value = post.content;
            tagsInput.value = post.tags;
            idInput.value = post.id;
        } else {
            modalTitle.innerText = 'Novo Post';
            document.getElementById('post-form').reset();
            idInput.value = '';
        }

        modal.classList.add('active');
    }

    closeModal() {
        document.getElementById('post-modal').classList.remove('active');
    }

    async savePost() {
        const idInput = document.getElementById('post-id').value;
        const title = document.getElementById('title').value;
        const content = document.getElementById('content').value;
        const tags = document.getElementById('tags').value;

        if (!title || !content) {
            this.showNotification('Título e conteúdo são obrigatórios!', 'error');
            return;
        }

        const postData = {
            id: idInput ? parseFloat(idInput) : Date.now(),
            title: title,
            content: content,
            tags: tags,
            date: new Date().toLocaleDateString('pt-BR'),
            isScraped: false,
            userId: auth.user ? auth.user.uid : 'local'
        };

        const existingIndex = this.posts.findIndex(p => p.id == postData.id);
        
        if (existingIndex > -1) {
            this.posts[existingIndex] = postData;
        } else {
            this.posts.unshift(postData);
        }

        // Persistência Híbrida
        this.saveToStorage();
        if (auth.user) {
            await this.saveToCloud(postData);
        }

        this.showNotification(existingIndex > -1 ? 'Post atualizado!' : 'Novo post salvo!');
        this.renderPosts();
        this.closeModal();
        this.updateStats();
    }

    async saveToCloud(post) {
        try {
            await db.collection('posts').doc(post.id.toString()).set(post);
            console.log('Sincronizado com a nuvem');
        } catch (e) {
            console.error('Erro ao sincronizar:', e);
        }
    }

    async loadFromCloud() {
        if (!auth.user) return;
        
        try {
            const snapshot = await db.collection('posts')
                .where('userId', '==', auth.user.uid)
                .get();
            
            const cloudPosts = [];
            snapshot.forEach(doc => cloudPosts.push(doc.data()));
            
            if (cloudPosts.length > 0) {
                this.posts = cloudPosts.sort((a, b) => b.id - a.id);
                this.saveToStorage();
                this.renderPosts();
                this.updateStats();
                this.showNotification('Dados sincronizados da nuvem!');
            }
        } catch (e) {
            console.error('Erro ao carregar da nuvem:', e);
        }
    }

    saveToStorage() {
        try {
            localStorage.setItem('oren_linkedin_posts', JSON.stringify(this.posts));
        } catch (e) {
            console.error('Erro no localStorage:', e);
        }
    }

    showNotification(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerText = message;
        document.body.appendChild(toast);
        
        setTimeout(() => {
            toast.classList.add('show');
            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => toast.remove(), 300);
            }, 3000);
        }, 100);
    }

    exportData() {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(this.posts, null, 4));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", "backup_posts_linkedin.json");
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    }

    deletePost(id) {
        if (confirm('Deseja excluir este rascunho?')) {
            this.posts = this.posts.filter(p => p.id !== id);
            this.saveToStorage();
            this.renderPosts();
            this.updateStats();
        }
    }

    copyToClipboard(text) {
        navigator.clipboard.writeText(text).then(() => {
            alert('Conteúdo copiado para o clipboard!');
        });
    }


    updateStats() {
        document.getElementById('count-total').innerText = this.posts.length;
        document.getElementById('count-ready').innerText = this.posts.filter(p => p.content.length > 50).length;
    }

    filterPosts(query) {
        const filtered = this.posts.filter(p => 
            p.title.toLowerCase().includes(query.toLowerCase()) || 
            p.content.toLowerCase().includes(query.toLowerCase())
        );
        this.renderPosts(filtered);
    }

    syncData() {
        location.reload();
    }

    renderPosts(dataToRender = this.posts) {
        const container = document.getElementById('posts-container');
        
        if (dataToRender.length === 0) {
            container.innerHTML = `
                <div class="loading-state">
                    <p>Nenhum post encontrado. Comece criando um ou rode o scraper!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = dataToRender.map(post => {
            const postString = JSON.stringify(post).replace(/"/g, '&quot;');
            return `
                <div class="post-card" onclick="app.openModal(${postString})" style="animation-delay: ${Math.random() * 0.5}s; cursor: pointer;">
                    <div class="post-header">
                        <div class="tag-list">
                            ${post.tags.split(',').map(tag => `<span class="tag">${tag.trim()}</span>`).join('')}
                            ${post.isScraped ? '<span class="tag" style="color: #7000ff">Sugerido</span>' : ''}
                        </div>
                    </div>
                    <h3 class="post-title">${post.title}</h3>
                    <div class="post-content">${post.content.replace(/\n/g, '<br>')}</div>
                    <div class="post-footer">
                        <span class="post-date">${post.date}</span>
                        <div class="post-actions">
                            <button class="icon-btn" onclick="event.stopPropagation(); app.copyToClipboard(\`${post.content.replace(/`/g, '\\`').replace(/\$/g, '\\$')}\` )" title="Copiar para LinkedIn">
                                <i data-lucide="copy"></i>
                            </button>
                            <button class="icon-btn" onclick="event.stopPropagation(); app.openModal(${postString})" title="Editar">
                                <i data-lucide="edit-3"></i>
                            </button>
                            <button class="icon-btn delete" onclick="event.stopPropagation(); app.deletePost(${post.id})" title="Excluir">
                                <i data-lucide="trash-2"></i>
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Re-initialize icons for new elements
        if (window.lucide) lucide.createIcons();
    }
}

// Global instance
const app = new PostManager();
window.app = app;
