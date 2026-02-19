class APIDocsGenerator {
    constructor() {
        this.endpoints = [];
        this.currentEditingId = null;
        this.selectedEndpointId = null;
        this.init();
    }

    init() {
        this.loadFromLocalStorage();
        this.bindEvents();
        this.render();
        this.updateProgress();
        this.initTheme();
    }

    bindEvents() {
        // Form submission
        document.getElementById('endpoint-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });

        // Theme toggle
        document.getElementById('theme-toggle').addEventListener('click', () => {
            this.toggleTheme();
        });

        // Export/Import
        document.getElementById('export-json').addEventListener('click', () => {
            this.exportToJSON();
        });

        document.getElementById('import-json').addEventListener('click', () => {
            document.getElementById('file-input').click();
        });

        document.getElementById('file-input').addEventListener('change', (e) => {
            this.importFromJSON(e.target.files[0]);
        });

        // Clear all
        document.getElementById('clear-all').addEventListener('click', () => {
            if (confirm('Êtes-vous sûr de vouloir supprimer tous les endpoints ?')) {
                this.clearAll();
            }
        });

        // Cancel edit
        document.getElementById('cancel-edit').addEventListener('click', () => {
            this.cancelEdit();
        });
    }

    handleFormSubmit() {
        const formData = this.getFormData();
        
        if (!this.validateForm(formData)) {
            return;
        }

        if (this.currentEditingId) {
            this.updateEndpoint(this.currentEditingId, formData);
        } else {
            this.addEndpoint(formData);
        }

        this.resetForm();
        this.render();
        this.updateProgress();
        this.saveToLocalStorage();
    }

    getFormData() {
        return {
            method: document.getElementById('method').value,
            url: document.getElementById('url').value,
            description: document.getElementById('description').value,
            parameters: this.parseJSON(document.getElementById('parameters').value),
            response: this.parseJSON(document.getElementById('response').value)
        };
    }

    validateForm(data) {
        if (!data.method || !data.url) {
            this.showNotification('Veuillez remplir les champs obligatoires', 'error');
            return false;
        }

        if (data.parameters === null) {
            this.showNotification('Le format des paramètres JSON est invalide', 'error');
            return false;
        }

        if (data.response === null) {
            this.showNotification('Le format de la réponse JSON est invalide', 'error');
            return false;
        }

        return true;
    }

    parseJSON(jsonString) {
        if (!jsonString.trim()) {
            return {};
        }
        
        try {
            return JSON.parse(jsonString);
        } catch (e) {
            return null;
        }
    }

    addEndpoint(data) {
        const endpoint = {
            id: Date.now().toString(),
            ...data,
            createdAt: new Date().toISOString()
        };
        
        this.endpoints.push(endpoint);
        this.showNotification('Endpoint ajouté avec succès', 'success');
    }

    updateEndpoint(id, data) {
        const index = this.endpoints.findIndex(ep => ep.id === id);
        if (index !== -1) {
            this.endpoints[index] = {
                ...this.endpoints[index],
                ...data,
                updatedAt: new Date().toISOString()
            };
            this.showNotification('Endpoint mis à jour avec succès', 'success');
        }
    }

    deleteEndpoint(id) {
        if (confirm('Êtes-vous sûr de vouloir supprimer cet endpoint ?')) {
            this.endpoints = this.endpoints.filter(ep => ep.id !== id);
            if (this.selectedEndpointId === id) {
                this.selectedEndpointId = null;
            }
            this.render();
            this.updateProgress();
            this.saveToLocalStorage();
            this.showNotification('Endpoint supprimé avec succès', 'success');
        }
    }

    editEndpoint(id) {
        const endpoint = this.endpoints.find(ep => ep.id === id);
        if (!endpoint) return;

        this.currentEditingId = id;
        document.getElementById('editing-id').value = id;
        document.getElementById('method').value = endpoint.method;
        document.getElementById('url').value = endpoint.url;
        document.getElementById('description').value = endpoint.description || '';
        document.getElementById('parameters').value = JSON.stringify(endpoint.parameters || {}, null, 2);
        document.getElementById('response').value = JSON.stringify(endpoint.response || {}, null, 2);

        document.getElementById('form-title').innerHTML = '<i class="fas fa-edit"></i> Modifier un Endpoint';
        document.getElementById('submit-text').textContent = 'Mettre à jour';
        document.getElementById('cancel-edit').style.display = 'inline-flex';

        // Scroll to form
        document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
    }

    cancelEdit() {
        this.resetForm();
    }

    resetForm() {
        document.getElementById('endpoint-form').reset();
        document.getElementById('editing-id').value = '';
        this.currentEditingId = null;
        
        document.getElementById('form-title').innerHTML = '<i class="fas fa-plus"></i> Ajouter un Endpoint';
        document.getElementById('submit-text').textContent = 'Ajouter';
        document.getElementById('cancel-edit').style.display = 'none';
    }

    selectEndpoint(id) {
        this.selectedEndpointId = id;
        this.renderSidebar();
        this.renderPreview();
    }

    render() {
        this.renderSidebar();
        this.renderPreview();
    }

    renderSidebar() {
        const container = document.getElementById('endpoints-list');
        
        if (this.endpoints.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    <p>Aucun endpoint ajouté</p>
                </div>
            `;
            return;
        }

        container.innerHTML = this.endpoints.map(endpoint => `
            <div class="endpoint-item ${this.selectedEndpointId === endpoint.id ? 'active' : ''}" 
                 onclick="app.selectEndpoint('${endpoint.id}')">
                <div class="endpoint-method method-${endpoint.method.toLowerCase()}">${endpoint.method}</div>
                <div class="endpoint-url">${endpoint.url}</div>
                <div class="endpoint-description">${endpoint.description || 'Aucune description'}</div>
                <div class="endpoint-actions">
                    <button class="btn-icon-sm" onclick="event.stopPropagation(); app.editEndpoint('${endpoint.id}')" title="Modifier">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon-sm" onclick="event.stopPropagation(); app.deleteEndpoint('${endpoint.id}')" title="Supprimer">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');
    }

    renderPreview() {
        const container = document.getElementById('preview-container');
        
        if (!this.selectedEndpointId) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-file-code"></i>
                    <p>Sélectionnez un endpoint pour voir le preview</p>
                </div>
            `;
            return;
        }

        const endpoint = this.endpoints.find(ep => ep.id === this.selectedEndpointId);
        if (!endpoint) return;

        container.innerHTML = `
            <div class="endpoint-preview">
                <div class="endpoint-preview-header">
                    <span class="endpoint-method method-${endpoint.method.toLowerCase()}">${endpoint.method}</span>
                    <div class="endpoint-preview-url">${endpoint.url}</div>
                </div>
                <div class="endpoint-preview-content">
                    ${endpoint.description ? `<div class="endpoint-preview-description">${endpoint.description}</div>` : ''}
                    
                    ${Object.keys(endpoint.parameters || {}).length > 0 ? `
                        <div class="collapsible">
                            <div class="collapsible-header" onclick="app.toggleCollapsible(this)">
                                <span><i class="fas fa-cog"></i> Paramètres</span>
                                <i class="fas fa-chevron-down"></i>
                            </div>
                            <div class="collapsible-content show">
                                <div class="json-preview">
                                    <pre><code class="language-json">${JSON.stringify(endpoint.parameters, null, 2)}</code></pre>
                                </div>
                            </div>
                        </div>
                    ` : ''}
                    
                    <div class="collapsible">
                        <div class="collapsible-header" onclick="app.toggleCollapsible(this)">
                            <span><i class="fas fa-code"></i> Réponse</span>
                            <i class="fas fa-chevron-down"></i>
                        </div>
                        <div class="collapsible-content show">
                            <div class="json-preview">
                                <pre><code class="language-json">${JSON.stringify(endpoint.response || {}, null, 2)}</code></pre>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Re-highlight syntax
        Prism.highlightAll();
    }

    toggleCollapsible(header) {
        const content = header.nextElementSibling;
        const icon = header.querySelector('.fa-chevron-down, .fa-chevron-up');
        
        content.classList.toggle('show');
        
        if (content.classList.contains('show')) {
            icon.classList.remove('fa-chevron-up');
            icon.classList.add('fa-chevron-down');
        } else {
            icon.classList.remove('fa-chevron-down');
            icon.classList.add('fa-chevron-up');
        }
    }

    updateProgress() {
        const count = this.endpoints.length;
        document.getElementById('endpoint-count').textContent = count;
        
        // Update progress bar (max 10 endpoints for full bar)
        const progress = Math.min((count / 10) * 100, 100);
        document.getElementById('progress-fill').style.width = `${progress}%`;
    }

    exportToJSON() {
        if (this.endpoints.length === 0) {
            this.showNotification('Aucun endpoint à exporter', 'warning');
            return;
        }

        const data = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            endpoints: this.endpoints
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `api-docs-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showNotification('Documentation exportée avec succès', 'success');
    }

    importFromJSON(file) {
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = JSON.parse(e.target.result);
                
                if (!data.endpoints || !Array.isArray(data.endpoints)) {
                    throw new Error('Format de fichier invalide');
                }

                this.endpoints = data.endpoints;
                this.selectedEndpointId = null;
                this.render();
                this.updateProgress();
                this.saveToLocalStorage();
                
                this.showNotification(`${data.endpoints.length} endpoints importés avec succès`, 'success');
            } catch (error) {
                this.showNotification('Erreur lors de l\'import: ' + error.message, 'error');
            }
        };
        reader.readAsText(file);
        
        // Reset file input
        document.getElementById('file-input').value = '';
    }

    clearAll() {
        this.endpoints = [];
        this.selectedEndpointId = null;
        this.currentEditingId = null;
        this.resetForm();
        this.render();
        this.updateProgress();
        this.saveToLocalStorage();
        this.showNotification('Tous les endpoints ont été supprimés', 'success');
    }

    initTheme() {
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', savedTheme);
        this.updateThemeIcon(savedTheme);
    }

    toggleTheme() {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        this.updateThemeIcon(newTheme);
    }

    updateThemeIcon(theme) {
        const icon = document.querySelector('#theme-toggle i');
        icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }

    saveToLocalStorage() {
        localStorage.setItem('api-endpoints', JSON.stringify(this.endpoints));
    }

    loadFromLocalStorage() {
        const saved = localStorage.getItem('api-endpoints');
        if (saved) {
            try {
                this.endpoints = JSON.parse(saved);
            } catch (e) {
                console.error('Erreur lors du chargement des données:', e);
                this.endpoints = [];
            }
        }
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <i class="fas ${this.getNotificationIcon(type)}"></i>
            <span>${message}</span>
        `;

        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 1rem 1.5rem;
            background: var(--bg-secondary);
            border: 1px solid var(--border-color);
            border-radius: var(--radius);
            box-shadow: var(--shadow-lg);
            z-index: 1000;
            display: flex;
            align-items: center;
            gap: 0.75rem;
            min-width: 300px;
            animation: slideIn 0.3s ease;
        `;

        // Add color based on type
        const colors = {
            success: 'var(--success-color)',
            error: 'var(--danger-color)',
            warning: 'var(--warning-color)',
            info: 'var(--primary-color)'
        };
        
        notification.style.borderLeft = `4px solid ${colors[type]}`;
        notification.querySelector('i').style.color = colors[type];

        document.body.appendChild(notification);

        // Remove after 3 seconds
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }, 3000);
    }

    getNotificationIcon(type) {
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            warning: 'fa-exclamation-triangle',
            info: 'fa-info-circle'
        };
        return icons[type] || icons.info;
    }
}

// Add slideOut animation
const style = document.createElement('style');
style.textContent = `
    @keyframes slideOut {
        to {
            opacity: 0;
            transform: translateX(100%);
        }
    }
`;
document.head.appendChild(style);

// Initialize app
const app = new APIDocsGenerator();
