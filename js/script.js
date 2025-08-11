/**
 * Retained.Legal Splash Page Scripts
 * 
 * This file contains all the JavaScript functionality for the Retained.Legal splash page,
 * including the testimonial slider, mobile navigation, video player,
 * advertisement video player, and other interactive elements.
 *
 * Modified: August 5, 2025
 */

document.addEventListener('DOMContentLoaded', function() {
    // Initialize all components
    initMobileNavigation();
    initTestimonialsSlider();
    initVideoPlayer();
    initAdvertisementVideo();
    initScrollEffects();
    initAnimations();
});

/**
 * Mobile Navigation Toggle
 */
function initMobileNavigation() {
    const mobileNavToggle = document.querySelector('.mobile-nav-toggle');
    
    if (mobileNavToggle) {
        mobileNavToggle.addEventListener('click', function() {
            const header = document.querySelector('.header');
            header.classList.toggle('nav-open');
            
            const isExpanded = mobileNavToggle.getAttribute('aria-expanded') === 'true';
            mobileNavToggle.setAttribute('aria-expanded', !isExpanded);
            
            // Toggle icon between bars and X
            const icon = mobileNavToggle.querySelector('i');
            icon.classList.toggle('fa-bars');
            icon.classList.toggle('fa-xmark');
            
            // Create mobile nav menu if it doesn't exist
            if (!document.querySelector('.mobile-nav')) {
                const nav = document.querySelector('.header__nav ul').cloneNode(true);
                const mobileNav = document.createElement('div');
                mobileNav.classList.add('mobile-nav');
                mobileNav.appendChild(nav);
                document.querySelector('.header .container').appendChild(mobileNav);
            }
            
            // Toggle mobile nav visibility
            const mobileNav = document.querySelector('.mobile-nav');
            if (mobileNav) {
                mobileNav.classList.toggle('is-active');
            }
        });
    }
}

/**
 * Animation and Effects
 */
function initAnimations() {
    // Animate elements when they come into view
    const animateOnScroll = () => {
        const elementsToAnimate = document.querySelectorAll('.feature-card, .tier-card, .testimonial-card');
        
        elementsToAnimate.forEach(element => {
            const elementTop = element.getBoundingClientRect().top;
            const elementVisible = 150;
            
            if (elementTop < window.innerHeight - elementVisible) {
                element.classList.add('animate-in');
            }
        });
    };
    
    // Run once on initial load
    animateOnScroll();
    
    // Add scroll event listener
    window.addEventListener('scroll', animateOnScroll);
    
    // Add particle effect to hero section
    const heroSection = document.querySelector('.hero');
    if (heroSection) {
        // Create canvas element for particles
        const canvas = document.createElement('canvas');
        canvas.classList.add('particles-canvas');
        canvas.style.position = 'absolute';
        canvas.style.top = '0';
        canvas.style.left = '0';
        canvas.style.width = '100%';
        canvas.style.height = '100%';
        canvas.style.pointerEvents = 'none';
        canvas.style.zIndex = '1';
        
        heroSection.appendChild(canvas);
        
        // Set canvas dimensions
        canvas.width = heroSection.clientWidth;
        canvas.height = heroSection.clientHeight;
        
        const ctx = canvas.getContext('2d');
        
        // Particle settings
        const particleCount = 50;
        const particles = [];
        
        // Create particles
        for (let i = 0; i < particleCount; i++) {
            particles.push({
                x: Math.random() * canvas.width,
                y: Math.random() * canvas.height,
                radius: Math.random() * 2 + 1,
                speedX: Math.random() * 1 - 0.5,
                speedY: Math.random() * 1 - 0.5,
                opacity: Math.random() * 0.5 + 0.1
            });
        }
        
        // Animation function
        function animateParticles() {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            for (let i = 0; i < particleCount; i++) {
                const particle = particles[i];
                
                // Update position
                particle.x += particle.speedX;
                particle.y += particle.speedY;
                
                // Check boundaries
                if (particle.x < 0 || particle.x > canvas.width) {
                    particle.speedX = -particle.speedX;
                }
                
                if (particle.y < 0 || particle.y > canvas.height) {
                    particle.speedY = -particle.speedY;
                }
                
                // Draw particle
                ctx.beginPath();
                ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
                ctx.fill();
                
                // Draw connections between particles
                for (let j = i + 1; j < particleCount; j++) {
                    const otherParticle = particles[j];
                    const dx = particle.x - otherParticle.x;
                    const dy = particle.y - otherParticle.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    
                    if (distance < 100) {
                        ctx.beginPath();
                        ctx.moveTo(particle.x, particle.y);
                        ctx.lineTo(otherParticle.x, otherParticle.y);
                        ctx.strokeStyle = `rgba(255, 255, 255, ${0.2 * (1 - distance / 100)})`;
                        ctx.stroke();
                    }
                }
            }
            
            requestAnimationFrame(animateParticles);
        }
        
        // Start animation
        animateParticles();
        
        // Handle window resize
        window.addEventListener('resize', () => {
            canvas.width = heroSection.clientWidth;
            canvas.height = heroSection.clientHeight;
        });
    }
}

/**
 * Testimonials Slider
 */
function initTestimonialsSlider() {
    const slider = document.getElementById('testimonials-slider');
    
    if (!slider) return;
    
    let currentSlide = 0;
    const testimonials = slider.querySelectorAll('.testimonial-card');
    
    if (testimonials.length <= 1) return;
    
    // Add navigation controls
    const nav = document.createElement('div');
    nav.className = 'testimonials__nav';
    
    // Create previous button
    const prevBtn = document.createElement('button');
    prevBtn.innerHTML = '<i class="fa-solid fa-chevron-left"></i>';
    prevBtn.className = 'testimonial-nav prev-btn';
    prevBtn.setAttribute('aria-label', 'Previous testimonial');
    
    // Create next button
    const nextBtn = document.createElement('button');
    nextBtn.innerHTML = '<i class="fa-solid fa-chevron-right"></i>';
    nextBtn.className = 'testimonial-nav next-btn';
    nextBtn.setAttribute('aria-label', 'Next testimonial');
    
    // Add event listeners
    prevBtn.addEventListener('click', showPreviousSlide);
    nextBtn.addEventListener('click', showNextSlide);
    
    // Add buttons to nav
    nav.appendChild(prevBtn);
    nav.appendChild(nextBtn);
    
    // Add nav after slider
    slider.parentNode.insertBefore(nav, slider.nextSibling);
    
    // Create indicator dots
    const indicators = document.createElement('div');
    indicators.className = 'testimonials__indicators';
    
    testimonials.forEach((_, index) => {
        const dot = document.createElement('button');
        dot.className = 'indicator-dot';
        dot.setAttribute('aria-label', `Go to testimonial ${index + 1}`);
        dot.addEventListener('click', () => goToSlide(index));
        indicators.appendChild(dot);
    });
    
    slider.parentNode.insertBefore(indicators, nav.nextSibling);
    
    // Set up initial state
    updateSlider();
    
    // Auto-advance slides every 5 seconds
    const autoAdvance = setInterval(showNextSlide, 5000);
    
    // Pause auto-advance when hovering over slider
    slider.addEventListener('mouseenter', () => clearInterval(autoAdvance));
    slider.addEventListener('mouseleave', () => setInterval(showNextSlide, 5000));
    
    function showNextSlide() {
        currentSlide = (currentSlide + 1) % testimonials.length;
        updateSlider();
    }
    
    function showPreviousSlide() {
        currentSlide = (currentSlide - 1 + testimonials.length) % testimonials.length;
        updateSlider();
    }
    
    function goToSlide(index) {
        currentSlide = index;
        updateSlider();
    }
    
    function updateSlider() {
        // Update testimonial cards
        testimonials.forEach((testimonial, index) => {
            if (index === currentSlide) {
                testimonial.style.display = 'block';
                testimonial.classList.add('active');
            } else {
                testimonial.style.display = 'none';
                testimonial.classList.remove('active');
            }
        });
        
        // Update indicator dots
        const dots = document.querySelectorAll('.indicator-dot');
        dots.forEach((dot, index) => {
            if (index === currentSlide) {
                dot.classList.add('active');
            } else {
                dot.classList.remove('active');
            }
        });
    }
}

/**
 * Video Player
 */
function initVideoPlayer() {
    const playButton = document.getElementById('play-demo');
    const demoVideo = document.getElementById('demo-video');
    
    if (!playButton || !demoVideo) return;
    
    // Hide video controls until play button is clicked
    demoVideo.controls = false;
    
    playButton.addEventListener('click', function() {
        // Hide play button
        playButton.style.display = 'none';
        
        // Show video controls and play
        demoVideo.controls = true;
        demoVideo.play();
    });
    
    // When video ends, show play button again
    demoVideo.addEventListener('ended', function() {
        playButton.style.display = 'flex';
        demoVideo.controls = false;
    });
    
    // When video is paused, show play button
    demoVideo.addEventListener('pause', function() {
        if (!demoVideo.ended) {
            playButton.style.display = 'flex';
        }
    });
    
    // When video starts playing, hide play button
    demoVideo.addEventListener('playing', function() {
        playButton.style.display = 'none';
    });
}

/**
 * Initialize Advertisement Video Player
 */
function initAdvertisementVideo() {
    const playButton = document.getElementById('advertisement-play');
    const advertisementVideo = document.getElementById('advertisement-video');
    const videoOverlay = document.querySelector('.video-overlay');
    
    if (!playButton || !advertisementVideo || !videoOverlay) return;
    
    // Initially hide video controls
    advertisementVideo.controls = false;
    
    // Play button click handler
    playButton.addEventListener('click', function() {
        videoOverlay.style.display = 'none';
        advertisementVideo.controls = true;
        advertisementVideo.play();
    });
    
    // Video overlay click handler
    videoOverlay.addEventListener('click', function() {
        videoOverlay.style.display = 'none';
        advertisementVideo.controls = true;
        advertisementVideo.play();
    });
    
    // Video ended handler
    advertisementVideo.addEventListener('ended', function() {
        videoOverlay.style.display = 'flex';
        advertisementVideo.controls = false;
    });
    
    // Video pause handler
    advertisementVideo.addEventListener('pause', function() {
        if (!advertisementVideo.ended) {
            videoOverlay.style.display = 'flex';
        }
    });
    
    // Video playing handler
    advertisementVideo.addEventListener('playing', function() {
        videoOverlay.style.display = 'none';
    });
}

/**
 * Scroll Effects
 */
function initScrollEffects() {
    // Change header background on scroll
    const header = document.querySelector('.header');
    
    if (header) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                header.classList.add('scrolled');
            } else {
                header.classList.remove('scrolled');
            }
        });
    }
    
    // Smooth scroll for navigation links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();
            
            const targetId = this.getAttribute('href');
            
            if (targetId === '#') return;
            
            const targetElement = document.querySelector(targetId);
            
            if (targetElement) {
                // Close mobile menu if it's open
                const mobileNav = document.querySelector('.mobile-nav');
                if (mobileNav && mobileNav.classList.contains('is-active')) {
                    document.querySelector('.mobile-nav-toggle').click();
                }
                
                // Scroll to target
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}
