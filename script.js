class GMapsIntelligenceAssistant {
    constructor() {
        this.map = null;
        this.groqApiKey = localStorage.getItem('groq_api_key') || '';
        this.markers = [];
        this.userLocation = null;
        this.settings = this.loadSettings();
        
        this.init();
    }

    init() {
        this.initializeMap();
        this.setupEventListeners();
        this.checkApiKey();
    }

    initializeMap() {
        // Initialize Leaflet map with OpenStreetMap (will be updated with user location)
        this.map = L.map('map').setView([20.5937, 78.9629], 5); // Temporary default

        // Add OpenStreetMap tile layer (free)
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(this.map);

        // Immediately try to get user's location and center map
        this.getUserLocationAndCenter();
    }

    setupEventListeners() {
        const userInput = document.getElementById('userInput');
        const sendButton = document.getElementById('sendButton');
        const locateBtn = document.getElementById('locateBtn');
        const clearBtn = document.getElementById('clearBtn');
        const saveConfig = document.getElementById('saveConfig');
        const skipConfig = document.getElementById('skipConfig');
        const settingsBtn = document.getElementById('settingsBtn');
        const closeSettings = document.getElementById('closeSettings');
        const saveSettings = document.getElementById('saveSettings');
        const resetSettings = document.getElementById('resetSettings');
        const clearData = document.getElementById('clearData');

        // Send message on button click or Enter key
        sendButton.addEventListener('click', () => this.sendMessage());
        userInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Map controls
        locateBtn.addEventListener('click', () => this.getUserLocation());
        clearBtn.addEventListener('click', () => this.clearMarkers());

        // API configuration
        saveConfig.addEventListener('click', () => this.saveApiKey());
        skipConfig.addEventListener('click', () => this.skipApiConfig());

        // Settings
        settingsBtn.addEventListener('click', () => this.openSettings());
        closeSettings.addEventListener('click', () => this.closeSettings());
        saveSettings.addEventListener('click', () => this.saveSettings());
        resetSettings.addEventListener('click', () => this.resetSettings());
        clearData.addEventListener('click', () => this.clearAllData());

        // Settings input handlers
        document.getElementById('defaultZoom').addEventListener('input', (e) => {
            document.getElementById('zoomValue').textContent = e.target.value;
        });
    }

    checkApiKey() {
        if (!this.groqApiKey) {
            document.getElementById('configModal').style.display = 'flex';
        }
    }

    saveApiKey() {
        const apiKey = document.getElementById('groqApiKey').value.trim();
        if (apiKey) {
            this.groqApiKey = apiKey;
            localStorage.setItem('groq_api_key', apiKey);
            document.getElementById('configModal').style.display = 'none';
            this.addMessage('assistant', '✅ API key saved! You can now use AI-powered location assistance.');
        } else {
            alert('Please enter a valid API key');
        }
    }

    skipApiConfig() {
        document.getElementById('configModal').style.display = 'none';
        this.addMessage('assistant', '📍 Map-only mode active. You can search for locations and view them on the map, but AI assistance is disabled.');
    }

    loadSettings() {
        const defaultSettings = {
            defaultZoom: 5,
            searchLimit: 5,
            animationsEnabled: true,
            autoLocation: true,
            totalQueries: 0,
            todayQueries: 0,
            locationsFound: 0,
            lastUsed: new Date().toDateString()
        };
        
        const savedSettings = localStorage.getItem('gmaps_settings');
        if (savedSettings) {
            const parsed = JSON.parse(savedSettings);
            // Reset daily counter if it's a new day
            if (parsed.lastUsed !== new Date().toDateString()) {
                parsed.todayQueries = 0;
                parsed.lastUsed = new Date().toDateString();
            }
            return { ...defaultSettings, ...parsed };
        }
        return defaultSettings;
    }

    saveSettingsToStorage() {
        localStorage.setItem('gmaps_settings', JSON.stringify(this.settings));
    }

    openSettings() {
        const settingsModal = document.getElementById('settingsModal');
        settingsModal.classList.remove('hidden');
        
        // Populate current settings
        document.getElementById('settingsGroqApiKey').value = this.groqApiKey;
        document.getElementById('defaultZoom').value = this.settings.defaultZoom;
        document.getElementById('zoomValue').textContent = this.settings.defaultZoom;
        document.getElementById('searchLimit').value = this.settings.searchLimit;
        document.getElementById('animationsEnabled').checked = this.settings.animationsEnabled;
        document.getElementById('autoLocation').checked = this.settings.autoLocation;
        
        // Update stats
        document.getElementById('totalQueries').textContent = this.settings.totalQueries;
        document.getElementById('todayQueries').textContent = this.settings.todayQueries;
        document.getElementById('locationsFound').textContent = this.settings.locationsFound;
        
        // Update API status
        this.updateApiStatus();
    }

    closeSettings() {
        document.getElementById('settingsModal').classList.add('hidden');
    }

    saveSettings() {
        // Update API key
        const newApiKey = document.getElementById('settingsGroqApiKey').value.trim();
        if (newApiKey !== this.groqApiKey) {
            this.groqApiKey = newApiKey;
            localStorage.setItem('groq_api_key', newApiKey);
        }

        // Update other settings
        this.settings.defaultZoom = parseInt(document.getElementById('defaultZoom').value);
        this.settings.searchLimit = parseInt(document.getElementById('searchLimit').value);
        this.settings.animationsEnabled = document.getElementById('animationsEnabled').checked;
        this.settings.autoLocation = document.getElementById('autoLocation').checked;

        this.saveSettingsToStorage();
        this.closeSettings();
        
        this.addMessage('assistant', '✅ Settings saved successfully!');
        
        // Apply animation setting
        if (!this.settings.animationsEnabled) {
            document.body.style.setProperty('--animation-duration', '0s');
        } else {
            document.body.style.removeProperty('--animation-duration');
        }
    }

    resetSettings() {
        if (confirm('Are you sure you want to reset all settings to default? This will not clear your API key.')) {
            const apiKey = this.groqApiKey; // Preserve API key
            this.settings = this.loadSettings();
            this.settings.totalQueries = 0;
            this.settings.todayQueries = 0;
            this.settings.locationsFound = 0;
            this.groqApiKey = apiKey;
            
            this.saveSettingsToStorage();
            this.openSettings(); // Refresh the modal
            this.addMessage('assistant', '🔄 Settings reset to default values!');
        }
    }

    clearAllData() {
        if (confirm('Are you sure you want to clear ALL data including API key, settings, and usage stats? This cannot be undone.')) {
            localStorage.removeItem('groq_api_key');
            localStorage.removeItem('gmaps_settings');
            
            this.groqApiKey = '';
            this.settings = this.loadSettings();
            
            this.closeSettings();
            this.addMessage('assistant', '🗑️ All data cleared. You will need to reconfigure your API key.');
            
            // Show config modal again
            setTimeout(() => {
                document.getElementById('configModal').style.display = 'flex';
            }, 1000);
        }
    }

    updateApiStatus() {
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');
        
        if (this.groqApiKey) {
            statusIndicator.textContent = '🟢';
            statusText.textContent = 'API key configured';
            statusText.style.color = '#28a745';
        } else {
            statusIndicator.textContent = '🔴';
            statusText.textContent = 'API key not configured';
            statusText.style.color = '#dc3545';
        }
    }

    updateStats(type) {
        switch(type) {
            case 'query':
                this.settings.totalQueries++;
                this.settings.todayQueries++;
                break;
            case 'location':
                this.settings.locationsFound++;
                break;
        }
        this.saveSettingsToStorage();
    }

    async sendMessage() {
        const userInput = document.getElementById('userInput');
        const message = userInput.value.trim();
        
        if (!message) return;

        // Add user message to chat
        this.addMessage('user', message);
        userInput.value = '';

        // Show loading state
        this.setLoadingState(true);

        // Update stats
        this.updateStats('query');

        try {
            // Process the message
            await this.processMessage(message);
        } catch (error) {
            console.error('Error processing message:', error);
            this.addMessage('assistant', '❌ Sorry, I encountered an error processing your request. Please try again.');
        } finally {
            this.setLoadingState(false);
        }
    }

    async processMessage(message) {
        // First, try to extract location from the message
        const locationData = await this.extractLocationFromMessage(message);
        
        if (locationData && locationData.length > 0) {
            // Add markers to map
            this.addMarkersToMap(locationData);
            // Update location stats
            this.updateStats('location');
        }

        // If we have API key, get AI response
        if (this.groqApiKey) {
            const aiResponse = await this.getAIResponse(message, locationData);
            this.addMessage('assistant', aiResponse);
        } else {
            // Provide basic response without AI
            const basicResponse = this.getBasicResponse(message, locationData);
            this.addMessage('assistant', basicResponse);
        }
    }

    async extractLocationFromMessage(message) {
        try {
            let searchQuery = message;
            let searchParams = `format=json&limit=${this.settings.searchLimit}&addressdetails=1`;
            
            // Check if user is asking for "near me" or "nearby" and we have user location
            const nearbyKeywords = ['near me', 'nearby', 'close by', 'around here', 'in this area', 'around me'];
            const isNearbySearch = nearbyKeywords.some(keyword => 
                message.toLowerCase().includes(keyword)
            );
            
            if (isNearbySearch && this.userLocation) {
                // For "near me" searches, use user location as center and search for POIs
                const { lat, lon } = this.userLocation;
                searchParams += `&lat=${lat}&lon=${lon}`;
                
                // Extract the type of place they're looking for
                const placeTypes = ['restaurant', 'coffee', 'shop', 'hospital', 'pharmacy', 'bank', 'atm', 'park', 'school', 'hotel', 'gas', 'fuel'];
                let searchType = '';
                
                for (let type of placeTypes) {
                    if (message.toLowerCase().includes(type)) {
                        searchType = type;
                        break;
                    }
                }
                
                if (searchType) {
                    searchQuery = searchType;
                } else {
                    // Try to extract the main search term
                    const words = message.toLowerCase().split(' ');
                    const stopWords = ['find', 'show', 'where', 'near', 'me', 'nearby', 'close', 'by', 'around', 'here', 'area', 'the', 'a', 'an'];
                    searchQuery = words.filter(word => !stopWords.includes(word)).join(' ') || 'amenity';
                }
            }
            
            const query = encodeURIComponent(searchQuery);
            const response = await fetch(`https://nominatim.openstreetmap.org/search?${searchParams}&q=${query}`);
            const data = await response.json();
            
            if (data && data.length > 0) {
                let results = data.map(item => ({
                    name: item.display_name,
                    lat: parseFloat(item.lat),
                    lon: parseFloat(item.lon),
                    type: item.type,
                    address: item.display_name,
                    distance: this.userLocation ? this.calculateDistance(
                        this.userLocation.lat, this.userLocation.lon,
                        parseFloat(item.lat), parseFloat(item.lon)
                    ) : null
                }));
                
                // Sort by distance if user location is available
                if (this.userLocation && isNearbySearch) {
                    results.sort((a, b) => (a.distance || Infinity) - (b.distance || Infinity));
                }
                
                return results;
            }
        } catch (error) {
            console.error('Error extracting location:', error);
        }
        
        return [];
    }

    calculateDistance(lat1, lon1, lat2, lon2) {
        // Calculate distance using Haversine formula
        const R = 6371; // Radius of the Earth in kilometers
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c; // Distance in kilometers
        return distance;
    }

    async getAIResponse(message, locationData) {
        try {
            const systemPrompt = `You are a location-aware GMaps Intelligence Assistant. You specialize in helping users find places and services near their current location. You have access to the user's location data and nearby places.

Your primary focus is:
- Finding nearby places and services
- Providing distance information when available
- Local business recommendations based on proximity
- Practical directions and accessibility info
- Real-time location-based assistance

Always prioritize:
- Closest/most convenient options first
- Practical information (distance, walking time)
- Local context and relevance
- User safety and accessibility

Keep responses conversational, helpful, and location-focused. Use emojis appropriately. Always mention distances when available.`;

            const userPrompt = `User query: "${message}"

${this.userLocation ? `User's current location: ${this.userLocation.lat}, ${this.userLocation.lon}` : 'User location not available'}

${locationData.length > 0 ? `Found nearby places: ${JSON.stringify(locationData.map(loc => ({
    name: loc.name,
    type: loc.type,
    distance: loc.distance ? `${loc.distance.toFixed(2)}km away` : 'distance unknown'
})), null, 2)}` : 'No specific locations found nearby.'}

Please provide a helpful, location-focused response. If distances are available, mention them. Prioritize the closest options.`;

            const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${this.groqApiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: 'llama-3.1-8b-instant',
                    messages: [
                        { role: 'system', content: systemPrompt },
                        { role: 'user', content: userPrompt }
                    ],
                    temperature: 0.7,
                    max_tokens: 1000
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            return data.choices[0].message.content;
        } catch (error) {
            console.error('Error getting AI response:', error);
            return '❌ Sorry, I couldn\'t connect to the AI service. Please check your API key or try again later.';
        }
    }

    getBasicResponse(message, locationData) {
        if (locationData.length > 0) {
            const location = locationData[0];
            const distanceText = location.distance ? ` (${location.distance.toFixed(2)}km away)` : '';
            
            let response = `📍 Found: **${location.name}**${distanceText}\n\nI've marked this location on the map for you!`;
            
            if (locationData.length > 1) {
                response += `\n\n� Found ${locationData.length} results total. The closest ones are shown on the map.`;
            }
            
            response += `\n\n�💡 *Enable AI features by adding your Groq API key in the settings for detailed recommendations and insights.*`;
            
            return response;
        } else {
            if (this.userLocation) {
                return `🤔 I couldn't find "${message}" near your current location. Try:\n• Being more specific (e.g., "Indian restaurants near me")\n• Different search terms\n• Expanding your search area\n\n💡 *Enable AI features for smarter location assistance.*`;
            } else {
                return `🤔 I couldn't find specific locations for "${message}". \n\n📍 **Allow location access** for personalized "near me" searches, or try specific place names.\n\n💡 *Enable AI features for intelligent location assistance.*`;
            }
        }
    }

    addMarkersToMap(locationData) {
        // Clear existing markers
        this.clearMarkers();

        locationData.forEach((location, index) => {
            const distanceText = location.distance ? 
                `<br><span style="color: #667eea; font-weight: bold;">📏 ${location.distance.toFixed(2)}km away</span>` : '';
            
            const marker = L.marker([location.lat, location.lon])
                .addTo(this.map)
                .bindPopup(`
                    <strong>${location.name}</strong><br>
                    <small>${location.address}</small><br>
                    <em>Type: ${location.type}</em>
                    ${distanceText}
                `);

            this.markers.push(marker);

            // Focus on the first location
            if (index === 0) {
                this.map.setView([location.lat, location.lon], 14);
                marker.openPopup();
            }
        });

        // If multiple locations, fit bounds to show all
        if (locationData.length > 1) {
            const group = new L.featureGroup(this.markers);
            this.map.fitBounds(group.getBounds().pad(0.1));
        }
    }

    clearMarkers() {
        this.markers.forEach(marker => {
            this.map.removeLayer(marker);
        });
        this.markers = [];
    }

    getUserLocationAndCenter() {
        if (navigator.geolocation) {
            // Show loading message
            this.addMessage('assistant', '🔍 Detecting your location to provide personalized recommendations...');
            
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const lat = position.coords.latitude;
                    const lon = position.coords.longitude;
                    
                    this.userLocation = { lat, lon };
                    this.map.setView([lat, lon], 15); // Closer zoom for user location
                    
                    // Add user location marker with custom styling
                    const userMarker = L.marker([lat, lon], {
                        icon: L.divIcon({
                            html: '<div class="user-location-pulse">📍</div>',
                            iconSize: [40, 40],
                            className: 'user-location-marker'
                        })
                    }).addTo(this.map)
                      .bindPopup('📍 You are here!')
                      .openPopup();
                    
                    this.markers.push(userMarker);
                    
                    // Get location name and welcome message
                    this.getLocationName(lat, lon);
                },
                (error) => {
                    console.error('Error getting location:', error);
                    let errorMessage = '❌ Unable to detect your location. ';
                    
                    switch(error.code) {
                        case error.PERMISSION_DENIED:
                            errorMessage += 'Please allow location access for personalized results. You can still search for specific places.';
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMessage += 'Location information is unavailable. You can search for specific places instead.';
                            break;
                        case error.TIMEOUT:
                            errorMessage += 'Location request timed out. You can search for specific places or try the location button again.';
                            break;
                        default:
                            errorMessage += 'An unknown error occurred. You can search for specific places.';
                            break;
                    }
                    
                    this.addMessage('assistant', errorMessage);
                },
                {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 300000 // 5 minutes
                }
            );
        } else {
            this.addMessage('assistant', '❌ Geolocation is not supported by this browser. Please search for your location manually.');
        }
    }

    async getLocationName(lat, lon) {
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&addressdetails=1`);
            const data = await response.json();
            
            if (data && data.display_name) {
                const locationParts = data.display_name.split(',');
                const area = locationParts[0] || 'Unknown Area';
                const city = data.address?.city || data.address?.town || data.address?.village || 'Unknown City';
                const state = data.address?.state || '';
                const country = data.address?.country || '';
                
                const locationString = `${area}, ${city}${state ? ', ' + state : ''}${country ? ', ' + country : ''}`;
                
                this.addMessage('assistant', `🎯 Great! I've located you in **${locationString}**. 

Now you can ask me things like:
• "Find restaurants near me"
• "Show coffee shops within 1km"  
• "Where's the nearest ATM?"
• "Find pharmacies nearby"
• "Show me parks in this area"`);
            } else {
                this.addMessage('assistant', '📍 Location detected! Ask me about nearby places, restaurants, or services.');
            }
        } catch (error) {
            console.error('Error getting location name:', error);
            this.addMessage('assistant', '📍 Location detected! Ask me about nearby places, restaurants, or services around you.');
        }
    }

    getUserLocation() {
        // This method is now used for the "Find my location" button
        this.getUserLocationAndCenter();
    }

    addMessage(sender, content) {
        const chatMessages = document.getElementById('chatMessages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}`;
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        // Convert markdown-like formatting to HTML
        const formattedContent = content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
        
        messageContent.innerHTML = formattedContent;
        messageDiv.appendChild(messageContent);
        chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    setLoadingState(isLoading) {
        const sendButton = document.getElementById('sendButton');
        const sendIcon = document.getElementById('sendIcon');
        const loadingIcon = document.getElementById('loadingIcon');
        
        if (isLoading) {
            sendButton.disabled = true;
            sendIcon.classList.add('hidden');
            loadingIcon.classList.remove('hidden');
        } else {
            sendButton.disabled = false;
            sendIcon.classList.remove('hidden');
            loadingIcon.classList.add('hidden');
        }
    }
}

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new GMapsIntelligenceAssistant();
});

// Add some sample queries for demonstration
const sampleQueries = [
    "Find restaurants near me",
    "Show coffee shops nearby", 
    "Where's the nearest ATM?",
    "Find pharmacies around here",
    "Show me parks in this area",
    "What hospitals are close by?"
];

// Add sample query functionality
document.addEventListener('DOMContentLoaded', () => {
    const userInput = document.getElementById('userInput');
    
    // Add placeholder cycling
    let currentSample = 0;
    setInterval(() => {
        if (userInput && document.activeElement !== userInput) {
            userInput.placeholder = sampleQueries[currentSample];
            currentSample = (currentSample + 1) % sampleQueries.length;
        }
    }, 3000);
});
