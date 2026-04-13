/* ========================================
   SmartQuiz AI - Application JavaScript
   ======================================== */

// ========================================
// DATA MANAGEMENT
// ========================================

// Initialize data from localStorage or set defaults
const AppData = {
    users: JSON.parse(localStorage.getItem('smartquiz_users')) || [],
    currentUser: JSON.parse(localStorage.getItem('smartquiz_currentUser')) || null,
    quizzes: JSON.parse(localStorage.getItem('smartquiz_quizzes')) || [],
    quizHistory: JSON.parse(localStorage.getItem('smartquiz_history')) || [],
    feedback: JSON.parse(localStorage.getItem('smartquiz_feedback')) || [],

    // Save to localStorage
    save() {
        localStorage.setItem('smartquiz_users', JSON.stringify(this.users));
        localStorage.setItem('smartquiz_currentUser', JSON.stringify(this.currentUser));
        localStorage.setItem('smartquiz_quizzes', JSON.stringify(this.quizzes));
        localStorage.setItem('smartquiz_history', JSON.stringify(this.quizHistory));
        localStorage.setItem('smartquiz_feedback', JSON.stringify(this.feedback));
    }
};

// ========================================
// QUIZ STATE
// ========================================
let quizState = {
    currentQuiz: null,
    currentQuestionIndex: 0,
    answers: {},
    markedForReview: [],
    startTime: null,
    timerInterval: null,
    timeRemaining: 0
};

// ========================================
// NAVIGATION & UI
// ========================================

// Show specific page
function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });

    // Show target page
    const targetPage = document.getElementById(pageName + 'Page');
    if (targetPage) {
        targetPage.classList.add('active');
    }

    // Update navigation
    updateNavigation(pageName);

    // Scroll to top
    window.scrollTo(0, 0);

    // Load page-specific data
    if (pageName === 'dashboard') {
        loadDashboard();
    } else if (pageName === 'history') {
        loadHistory();
    }
}

// Update navigation state
function updateNavigation(pageName) {
    // Update nav links
    document.querySelectorAll('.nav-links a').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('onclick') && link.getAttribute('onclick').includes(pageName)) {
            link.classList.add('active');
        }
    });
}

// Handle Get Started button
function handleGetStarted() {
    if (AppData.currentUser) {
        showPage('dashboard');
    } else {
        showLoginModal();
    }
}

// ========================================
// AUTHENTICATION
// ========================================

// Show login modal
function showLoginModal() {
    closeAllModals();
    document.getElementById('loginModal').classList.add('active');
}

// Show register modal
function showRegisterModal() {
    closeAllModals();
    document.getElementById('registerModal').classList.add('active');
}

// Close all modals
function closeAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.remove('active');
    });
}

// Close specific modal
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Switch between modals
function switchModal(fromModal, toModal) {
    document.getElementById(fromModal).classList.remove('active');
    document.getElementById(toModal).classList.add('active');
}

// Handle registration
function handleRegister(event) {
    event.preventDefault();

    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim().toLowerCase();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirm').value;

    // Validation
    if (!name || !email || !password || !confirmPassword) {
        showToast('Please fill in all fields', 'error');
        return;
    }

    if (password !== confirmPassword) {
        showToast('Passwords do not match', 'error');
        return;
    }

    if (password.length < 6) {
        showToast('Password must be at least 6 characters', 'error');
        return;
    }

    // Check if user exists
    const existingUser = AppData.users.find(u => u.email === email);
    if (existingUser) {
        showToast('Email already registered', 'error');
        return;
    }

    // Create new user
    const newUser = {
        id: generateId(),
        name: name,
        email: email,
        password: password,
        createdAt: new Date().toISOString()
    };

    AppData.users.push(newUser);
    AppData.currentUser = newUser;
    AppData.save();

    // Close modal and update UI
    closeModal('registerModal');
    updateAuthUI();
    showToast('Account created successfully!', 'success');
    showPage('dashboard');
}

// Handle login
function handleLogin(event) {
    event.preventDefault();

    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;
    const rememberMe = document.getElementById('rememberMe').checked;

    // Find user
    const user = AppData.users.find(u => u.email === email && u.password === password);

    if (!user) {
        showToast('Invalid email or password', 'error');
        return;
    }

    // Set current user
    AppData.currentUser = user;
    AppData.save();

    // Close modal and update UI
    closeModal('loginModal');
    updateAuthUI();
    showToast('Welcome back, ' + user.name + '!', 'success');
    showPage('dashboard');
}

// Logout
function logout() {
    AppData.currentUser = null;
    AppData.save();
    updateAuthUI();
    showPage('home');
    showToast('Logged out successfully', 'success');
}

// Update authentication UI
function updateAuthUI() {
    const navAuth = document.getElementById('navAuth');
    const navUser = document.getElementById('navUser');
    const userName = document.getElementById('userName');
    const userAvatar = document.getElementById('userAvatar');
    const dashboardUserName = document.getElementById('dashboardUserName');

    if (AppData.currentUser) {
        navAuth.style.display = 'none';
        navUser.style.display = 'flex';

        const name = AppData.currentUser.name;
        userName.textContent = name;
        userAvatar.textContent = name.charAt(0).toUpperCase();

        if (dashboardUserName) {
            dashboardUserName.textContent = name;
        }
    } else {
        navAuth.style.display = 'flex';
        navUser.style.display = 'none';
    }
}

// Toggle user menu
function toggleUserMenu() {
    const menu = document.getElementById('userMenu');
    menu.classList.toggle('show');
}

// Toggle mobile menu
function toggleMobileMenu() {
    const navLinks = document.getElementById('navLinks');
    navLinks.classList.toggle('show');
}

// ========================================
// QUIZ GENERATION
// ========================================

// Update question count display
function updateQuestionCount(value) {
    document.getElementById('questionCountValue').textContent = value;
}

// Generate quiz
function generateQuiz(event) {
    event.preventDefault();

    if (!AppData.currentUser) {
        showToast('Please login to generate quizzes', 'error');
        showLoginModal();
        return;
    }

    const examType = document.getElementById('examType').value;
    const subject = document.getElementById('subject').value.trim();
    const topic = document.getElementById('topic').value.trim();
    const questionType = document.getElementById('questionType').value;
    const questionCount = parseInt(document.getElementById('questionCount').value);
    const difficulty = document.getElementById('difficulty').value;
    const timeDuration = parseInt(document.getElementById('timeDuration').value);

    // Validation
    if (!examType || !subject || !topic || !questionType) {
        showToast('Please fill in all fields', 'error');
        return;
    }

    // Show loading modal
    document.getElementById('loadingModal').classList.add('active');

    // Simulate AI generation delay (2-4 seconds)
    const delay = 2000 + Math.random() * 2000;

    setTimeout(() => {
        // Generate questions
        const questions = generateQuestions(subject, topic, questionCount, questionType, difficulty, examType);

        // Create quiz object
        const quiz = {
            id: generateId(),
            userId: AppData.currentUser.id,
            examType: examType,
            subject: subject,
            topic: topic,
            questionType: questionType,
            difficulty: difficulty,
            timeDuration: timeDuration,
            questionCount: questionCount,
            questions: questions,
            createdAt: new Date().toISOString(),
            completed: false,
            score: null
        };

        // Save quiz
        AppData.quizzes.push(quiz);
        AppData.quizHistory.push({
            ...quiz,
            completedAt: null
        });
        AppData.save();

        // Close loading modal
        document.getElementById('loadingModal').classList.remove('active');

        // Show success
        showToast('Quiz generated successfully!', 'success');

        // Start the quiz
        startQuiz(quiz.id);

    }, delay);
}

// Generate questions using AI simulation
function generateQuestions(subject, topic, count, questionType, difficulty, examType) {
    const questions = [];

    for (let i = 1; i <= count; i++) {
        let question;

        if (questionType === 'objective' || questionType === 'both') {
            // Generate MCQ
            question = generateMCQ(i, subject, topic, difficulty, examType);
        } else {
            // Generate subjective
            question = generateSubjective(i, subject, topic, difficulty, examType);
        }

        questions.push(question);
    }

    return questions;
}

// Generate MCQ question
function generateMCQ(index, subject, topic, difficulty, examType) {
    const mcqTemplates = [
        {
            question: `What is the primary purpose of ${topic} in ${subject}?`,
            options: [
                `To understand the fundamental concepts of ${topic}`,
                `To solve complex problems related to ${topic}`,
                `To apply ${topic} in real-world scenarios`,
                `All of the above`
            ],
            correct: 3
        },
        {
            question: `Which of the following is NOT a characteristic of ${topic}?`,
            options: [
                `Essential for ${subject} understanding`,
                `Used in advanced applications`,
                `Irrelevant for exams`,
                `Foundation for advanced topics`
            ],
            correct: 2
        },
        {
            question: `The concept of ${topic} is primarily used in:`,
            options: [
                `Only theoretical studies`,
                `Practical applications of ${subject}`,
                `Historical context only`,
                `None of these`
            ],
            correct: 1
        },
        {
            question: `In ${subject}, ${topic} plays a crucial role in:`,
            options: [
                `Problem solving and analysis`,
                `Historical research only`,
                `Memorization techniques`,
                `Physical fitness`
            ],
            correct: 0
        },
        {
            question: `Students studying ${topic} should focus on:`,
            options: [
                `Understanding core principles`,
                `Practical implementation`,
                `Both theoretical and practical aspects`,
                `Memorizing formulas only`
            ],
            correct: 2
        }
    ];

    const template = mcqTemplates[Math.floor(Math.random() * mcqTemplates.length)];

    // Adjust difficulty by modifying the question
    let difficultyPrefix = '';
    if (difficulty === 'easy') difficultyPrefix = 'Basic: ';
    else if (difficulty === 'hard') difficultyPrefix = 'Advanced: ';

    return {
        id: generateId(),
        number: index,
        type: 'objective',
        question: difficultyPrefix + template.question,
        options: template.options,
        correct: template.correct,
        explanation: `The correct answer is "${template.options[template.correct]}" because it best describes the concept of ${topic} in ${subject}.`
    };
}

// Generate subjective question
function generateSubjective(index, subject, topic, difficulty, examType) {
    const subjectiveTemplates = [
        {
            question: `Explain the significance of ${topic} in ${subject} and its applications.`,
            answer: `${topic} is a fundamental concept in ${subject} that plays a crucial role in understanding advanced topics. It provides the foundation for problem-solving and analytical thinking. In practical applications, ${topic} is used in various real-world scenarios including [application examples]. Understanding this concept is essential for students appearing in ${examType} examinations as it forms the basis for many complex problems.`
        },
        {
            question: `Describe the relationship between ${topic} and other concepts in ${subject}.`,
            answer: `${topic} in ${subject} is interconnected with several other concepts. It builds upon basic principles and serves as a prerequisite for understanding advanced topics. The relationship can be understood through: 1) Foundational concepts, 2) Intermediate applications, 3) Advanced implementations. Students must have a clear understanding of these connections to excel in ${examType} exams.`
        },
        {
            question: `What are the key points to remember about ${topic} for ${examType} preparation?`,
            answer: `For ${examType} preparation, the following key points about ${topic} in ${subject} are important: 1) Understand the fundamental definitions and concepts, 2) Practice related problems regularly, 3) Focus on application-based questions, 4) Review common formulas and their derivations, 5) Solve previous year questions. These points will help in scoring well in the examination.`
        },
        {
            question: `Discuss the practical applications of ${topic} in real-world scenarios.`,
            answer: `${topic} finds extensive applications in real-world scenarios. Some key applications include: [Application 1], [Application 2], and [Application 3]. The practical implementation of ${topic} demonstrates its importance in solving real-life problems. Understanding these applications helps students connect theoretical knowledge with practical usage, which is crucial for ${examType} examinations.`
        },
        {
            question: `How should students approach learning ${topic} for better understanding?`,
            answer: `Students should adopt a systematic approach to learn ${topic} in ${subject}: 1) Start with basic concepts and definitions, 2) Understand the underlying principles, 3) Practice numerical problems, 4) Refer to standard textbooks, 5) Solve mock test questions, 6) Take note of important formulas and theorems. This structured approach ensures comprehensive understanding essential for ${examType} exams.`
        }
    ];

    const template = subjectiveTemplates[Math.floor(Math.random() * subjectiveTemplates.length)];

    // Adjust based on difficulty
    let difficultyModifier = '';
    if (difficulty === 'easy') {
        difficultyModifier = '[Note: Focus on basic definitions and simple applications] ';
    } else if (difficulty === 'hard') {
        difficultyModifier = '[Note: Include advanced concepts and complex problem-solving approaches] ';
    }

    return {
        id: generateId(),
        number: index,
        type: 'subjective',
        question: difficultyModifier + template.question,
        answer: template.answer,
        sampleAnswer: template.answer
    };
}

// ========================================
// QUIZ TAKING
// ========================================

// Start quiz
function startQuiz(quizId) {
    const quiz = AppData.quizzes.find(q => q.id === quizId);
    if (!quiz) {
        showToast('Quiz not found', 'error');
        return;
    }

    // Initialize quiz state
    quizState = {
        currentQuiz: quiz,
        currentQuestionIndex: 0,
        answers: {},
        markedForReview: [],
        startTime: new Date(),
        timerInterval: null,
        timeRemaining: quiz.timeDuration * 60
    };

    // Show quiz page
    showPage('quiz');

    // Display quiz info
    document.getElementById('quizTitle').textContent = `${quiz.subject} - ${quiz.topic}`;
    document.getElementById('quizExamType').textContent = quiz.examType.charAt(0).toUpperCase() + quiz.examType.slice(1);
    document.getElementById('quizSubject').textContent = quiz.subject;
    document.getElementById('quizDifficulty').textContent = quiz.difficulty.charAt(0).toUpperCase() + quiz.difficulty.slice(1);

    // Start timer
    startTimer();

    // Display first question
    displayQuestion(0);

    // Generate question dots
    generateQuestionDots();
}

// Start timer
function startTimer() {
    updateTimerDisplay();

    quizState.timerInterval = setInterval(() => {
        quizState.timeRemaining--;
        updateTimerDisplay();

        if (quizState.timeRemaining <= 0) {
            clearInterval(quizState.timerInterval);
            submitQuiz();
        }
    }, 1000);
}

// Update timer display
function updateTimerDisplay() {
    const minutes = Math.floor(quizState.timeRemaining / 60);
    const seconds = quizState.timeRemaining % 60;
    const display = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    document.getElementById('timerDisplay').textContent = display;

    // Warning state
    const timerElement = document.getElementById('quizTimer');
    if (quizState.timeRemaining <= 60) {
        timerElement.classList.add('warning');
    } else {
        timerElement.classList.remove('warning');
    }
}

// Display question
function displayQuestion(index) {
    quizState.currentQuestionIndex = index;
    const quiz = quizState.currentQuiz;
    const question = quiz.questions[index];

    // Update progress
    const progress = ((index + 1) / quiz.questions.length) * 100;
    document.getElementById('progressFill').style.width = progress + '%';
    document.getElementById('progressText').textContent = `Question ${index + 1} of ${quiz.questions.length}`;

    // Build question HTML
    let questionHTML = `
        <div class="question-container">
            <span class="question-number">Q${question.number}</span>
            <p class="question-text">${question.question}</p>
    `;

    if (question.type === 'objective') {
        questionHTML += '<div class="options-list">';
        const options = ['A', 'B', 'C', 'D'];
        question.options.forEach((option, i) => {
            const isSelected = quizState.answers[index] === i;
            questionHTML += `
                <div class="option-item ${isSelected ? 'selected' : ''}" onclick="selectOption(${i})">
                    <span class="option-letter">${options[i]}</span>
                    <span class="option-text">${option}</span>
                </div>
            `;
        });
        questionHTML += '</div>';
    } else {
        questionHTML += `
            <textarea class="subjective-answer" 
                placeholder="Write your answer here..." 
                onchange="saveSubjectiveAnswer(this.value)">${quizState.answers[index] || ''}</textarea>
        `;
    }

    questionHTML += '</div>';

    document.getElementById('quizContent').innerHTML = questionHTML;

    // Update navigation buttons
    updateNavigationButtons();

    // Update question dots
    updateQuestionDots();

    // Show/hide submit button based on quiz completion
    const submitBtn = document.getElementById('submitBtn');
    if (isQuizComplete()) {
        submitBtn.style.display = 'inline-flex';
    } else {
        submitBtn.style.display = 'none';
    }
}

// Select option (objective question)
function selectOption(optionIndex) {
    quizState.answers[quizState.currentQuestionIndex] = optionIndex;

    // Update UI
    document.querySelectorAll('.option-item').forEach((item, index) => {
        if (index === optionIndex) {
            item.classList.add('selected');
        } else {
            item.classList.remove('selected');
        }
    });
}

// Save subjective answer
function saveSubjectiveAnswer(answer) {
    quizState.answers[quizState.currentQuestionIndex] = answer;
}

// Mark for review
function markForReview() {
    const index = quizState.currentQuestionIndex;
    if (quizState.markedForReview.includes(index)) {
        quizState.markedForReview = quizState.markedForReview.filter(i => i !== index);
        showToast('Removed from review', 'success');
    } else {
        quizState.markedForReview.push(index);
        showToast('Marked for review', 'success');
    }
    updateQuestionDots();
}

// Check if quiz is complete (all questions answered)
function isQuizComplete() {
    if (!quizState.currentQuiz) return false;
    const totalQuestions = quizState.currentQuiz.questions.length;
    const answeredCount = Object.keys(quizState.answers).length;
    return answeredCount === totalQuestions;
}

// Previous question
function prevQuestion() {
    if (quizState.currentQuestionIndex > 0) {
        displayQuestion(quizState.currentQuestionIndex - 1);
    }
}

// Next question
function nextQuestion() {
    if (quizState.currentQuestionIndex < quizState.currentQuiz.questions.length - 1) {
        displayQuestion(quizState.currentQuestionIndex + 1);
    }
}

// Handle early submit when quiz complete
function handleEarlySubmit() {
    if (!isQuizComplete()) {
        showToast('Please answer all questions before submitting', 'error');
        return;
    }

    if (confirm('Are you sure you want to submit the quiz early? Time remaining will be forfeited.')) {
        submitQuiz();
    }
}

// Update navigation buttons
function updateNavigationButtons() {
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');
    const quiz = quizState.currentQuiz;

    prevBtn.disabled = quizState.currentQuestionIndex === 0;
    nextBtn.disabled = quizState.currentQuestionIndex === quiz.questions.length - 1;

    // If quiz complete, prioritize submit over next
    if (isQuizComplete()) {
        nextBtn.style.display = 'none';
    } else {
        nextBtn.style.display = 'inline-flex';
    }
}

// Generate question dots
function generateQuestionDots() {
    const quiz = quizState.currentQuiz;
    const dotsContainer = document.getElementById('questionDots');

    let dotsHTML = '';
    for (let i = 0; i < quiz.questions.length; i++) {
        dotsHTML += `
            <div class="question-dot" onclick="displayQuestion(${i})">${i + 1}</div>
        `;
    }

    dotsContainer.innerHTML = dotsHTML;
}

// Update question dots
function updateQuestionDots() {
    const dots = document.querySelectorAll('.question-dot');
    const quiz = quizState.currentQuiz;

    dots.forEach((dot, index) => {
        dot.classList.remove('current', 'answered', 'review');

        if (index === quizState.currentQuestionIndex) {
            dot.classList.add('current');
        } else if (quizState.markedForReview.includes(index)) {
            dot.classList.add('review');
        } else if (quizState.answers[index] !== undefined) {
            dot.classList.add('answered');
        }
    });
}

// Submit quiz
function submitQuiz() {
    clearInterval(quizState.timerInterval);

    const quiz = quizState.currentQuiz;
    const answers = quizState.answers;

    // Calculate score
    let correct = 0;
    let incorrect = 0;
    let totalObjective = 0;
    let answeredObjective = 0;

    quiz.questions.forEach((question, index) => {
        if (question.type === 'objective') {
            totalObjective++;
            if (answers[index] === question.correct) {
                correct++;
            } else if (answers[index] !== undefined) {
                incorrect++;
            }
            if (answers[index] !== undefined) {
                answeredObjective++;
            }
        }
    });

    const score = totalObjective > 0 ? Math.round((correct / totalObjective) * 100) : 0;

    // Calculate time taken
    const endTime = new Date();
    const timeTaken = Math.round((endTime - quizState.startTime) / 60000);

    // Update quiz in storage
    const quizIndex = AppData.quizzes.findIndex(q => q.id === quiz.id);
    if (quizIndex !== -1) {
        AppData.quizzes[quizIndex].completed = true;
        AppData.quizzes[quizIndex].score = score;
        AppData.quizzes[quizIndex].timeTaken = timeTaken;
        AppData.quizzes[quizIndex].answers = answers;
    }

    // Update history
    const historyIndex = AppData.quizHistory.findIndex(q => q.id === quiz.id);
    if (historyIndex !== -1) {
        AppData.quizHistory[historyIndex].completed = true;
        AppData.quizHistory[historyIndex].score = score;
        AppData.quizHistory[historyIndex].completedAt = endTime.toISOString();
    }

    AppData.save();

    // Show results
    showResults(score, correct, incorrect, timeTaken, quiz);
}

// ========================================
// RESULTS
// ========================================

// Show results
function showResults(score, correct, incorrect, timeTaken, quiz) {
    showPage('results');

    // Update score display
    document.getElementById('scorePercent').textContent = score + '%';
    document.getElementById('correctCount').textContent = correct;
    document.getElementById('incorrectCount').textContent = incorrect;
    document.getElementById('timeTaken').textContent = timeTaken + ' min';

    // Animate score circle
    const circle = document.getElementById('scoreCircle');
    const circumference = 2 * Math.PI * 45;
    const offset = circumference - (score / 100) * circumference;

    setTimeout(() => {
        circle.style.strokeDashoffset = offset;
    }, 100);

    // Update celebration based on score
    const celebration = document.getElementById('celebration');
    if (score >= 80) {
        celebration.innerHTML = '<i class="fas fa-trophy"></i>';
        celebration.style.background = 'linear-gradient(135deg, #10B981, #059669)';
    } else if (score >= 60) {
        celebration.innerHTML = '<i class="fas fa-star"></i>';
        celebration.style.background = 'linear-gradient(135deg, #3B82F6, #2563EB)';
    } else {
        celebration.innerHTML = '<i class="fas fa-lightbulb"></i>';
        celebration.style.background = 'linear-gradient(135deg, #F59E0B, #D97706)';
    }

    // Generate review content
    generateReviewContent(quiz);

    // Reset star rating
    resetStarRating();
}

// Generate review content
function generateReviewContent(quiz) {
    const reviewContainer = document.getElementById('reviewContent');
    let reviewHTML = '';

    quiz.questions.forEach((question, index) => {
        const userAnswer = quizState.answers[index];
        let status = '';
        let statusClass = '';

        if (question.type === 'objective') {
            if (userAnswer === question.correct) {
                status = 'Correct';
                statusClass = 'correct';
            } else if (userAnswer !== undefined) {
                status = 'Incorrect';
                statusClass = 'incorrect';
            } else {
                status = 'Not Answered';
                statusClass = '';
            }
        } else {
            status = 'Subjective';
            statusClass = '';
        }

        reviewHTML += `
            <div class="review-item">
                <p class="review-question">Q${question.number}. ${question.question}</p>
                <p class="review-answer"><strong>Your Answer:</strong> ${question.type === 'objective'
                ? (userAnswer !== undefined ? question.options[userAnswer] : 'Not answered')
                : (userAnswer || 'Not answered')
            }</p>
                ${question.type === 'objective'
                ? `<p class="review-answer"><strong>Correct Answer:</strong> ${question.options[question.correct]}</p>`
                : `<p class="review-answer"><strong>Sample Answer:</strong> ${question.answer}</p>`
            }
                <p class="review-status ${statusClass}">${status}</p>
            </div>
        `;
    });

    reviewContainer.innerHTML = reviewHTML;
}

// ========================================
// FEEDBACK
// ========================================

// Reset star rating
function resetStarRating() {
    document.querySelectorAll('.star-rating i').forEach(star => {
        star.classList.remove('active');
    });
}

// Setup star rating click handlers
document.addEventListener('DOMContentLoaded', function () {
    const stars = document.querySelectorAll('.star-rating i');
    stars.forEach(star => {
        star.addEventListener('click', function () {
            const rating = parseInt(this.dataset.rating);

            // Set active stars
            stars.forEach((s, index) => {
                if (index < rating) {
                    s.classList.add('active');
                } else {
                    s.classList.remove('active');
                }
            });

            // Store rating
            star.dataset.selectedRating = rating;
        });
    });
});

// Submit feedback
function submitFeedback() {
    if (!AppData.currentUser) {
        showToast('Please login to submit feedback', 'error');
        return;
    }

    const rating = document.querySelector('.star-rating i.active')?.dataset.rating || 0;
    const comment = document.getElementById('feedbackComment').value.trim();

    if (rating === 0) {
        showToast('Please select a rating', 'error');
        return;
    }

    const feedback = {
        id: generateId(),
        userId: AppData.currentUser.id,
        quizId: quizState.currentQuiz?.id,
        rating: rating,
        comment: comment,
        createdAt: new Date().toISOString()
    };

    AppData.feedback.push(feedback);
    AppData.save();

    showToast('Thank you for your feedback!', 'success');

    // Disable submit
    document.querySelector('.feedback-section .btn').disabled = true;
    document.querySelector('.feedback-section .btn').textContent = 'Feedback Submitted';
}

// ========================================
// HISTORY & DASHBOARD
// ========================================

// Load dashboard
function loadDashboard() {
    if (!AppData.currentUser) {
        showLoginModal();
        return;
    }

    const userQuizzes = AppData.quizzes.filter(q => q.userId === AppData.currentUser.id);
    const recentQuizzes = userQuizzes.slice(-6).reverse();

    const container = document.getElementById('recentQuizzes');

    if (recentQuizzes.length === 0) {
        container.innerHTML = `
            <div class="no-quizzes">
                <i class="fas fa-inbox"></i>
                <p>No quizzes yet. Generate your first quiz!</p>
            </div>
        `;
        return;
    }

    container.innerHTML = recentQuizzes.map(quiz => createQuizCard(quiz)).join('');
}

// Create quiz card HTML
function createQuizCard(quiz) {
    const examTypeClass = quiz.examType;
    const difficultyClass = quiz.difficulty;

    return `
        <div class="quiz-card">
            <div class="quiz-card-header">
                <div>
                    <h3 class="quiz-card-title">${quiz.subject}</h3>
                    <p class="quiz-card-topic">${quiz.topic}</p>
                </div>
            </div>
            <div class="quiz-card-badges">
                <span class="badge ${examTypeClass}">${quiz.examType}</span>
                <span class="badge ${difficultyClass}">${quiz.difficulty}</span>
            </div>
            <div class="quiz-card-meta">
                <span><i class="fas fa-list-ol"></i> ${quiz.questionCount} Questions</span>
                <span><i class="fas fa-clock"></i> ${quiz.timeDuration} min</span>
                ${quiz.completed ? `<span><i class="fas fa-check-circle"></i> Score: ${quiz.score}%</span>` : ''}
            </div>
            <div class="quiz-card-actions">
                <button class="btn btn-primary" onclick="startQuiz('${quiz.id}')">
                    <i class="fas fa-play"></i> ${quiz.completed ? 'Review' : 'Start'}
                </button>
                <button class="btn btn-outline" onclick="deleteQuiz('${quiz.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// Load history
function loadHistory() {
    if (!AppData.currentUser) {
        showLoginModal();
        return;
    }

    const userQuizzes = AppData.quizzes.filter(q => q.userId === AppData.currentUser.id).reverse();

    const container = document.getElementById('historyList');

    if (userQuizzes.length === 0) {
        container.innerHTML = `
            <div class="no-quizzes">
                <i class="fas fa-inbox"></i>
                <p>No quiz history yet. Start generating quizzes!</p>
            </div>
        `;
        return;
    }

    container.innerHTML = userQuizzes.map(quiz => createHistoryItem(quiz)).join('');
}

// Create history item HTML
function createHistoryItem(quiz) {
    const date = new Date(quiz.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });

    return `
        <div class="history-item">
            <div class="history-item-info">
                <h3>${quiz.subject} - ${quiz.topic}</h3>
                <div class="history-item-meta">
                    <span class="badge ${quiz.examType}">${quiz.examType}</span>
                    <span><i class="fas fa-calendar"></i> ${date}</span>
                    <span><i class="fas fa-list-ol"></i> ${quiz.questionCount} Questions</span>
                    ${quiz.completed ? `<span><i class="fas fa-percentage"></i> Score: ${quiz.score}%</span>` : ''}
                </div>
            </div>
            <div class="history-item-actions">
                <button class="btn btn-primary" onclick="startQuiz('${quiz.id}')">
                    <i class="fas fa-play"></i> ${quiz.completed ? 'Review' : 'Start'}
                </button>
                <button class="btn btn-outline" onclick="deleteQuiz('${quiz.id}')">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

// Delete quiz
function deleteQuiz(quizId) {
    if (!confirm('Are you sure you want to delete this quiz?')) {
        return;
    }

    AppData.quizzes = AppData.quizzes.filter(q => q.id !== quizId);
    AppData.quizHistory = AppData.quizHistory.filter(q => q.id !== quizId);
    AppData.save();

    showToast('Quiz deleted', 'success');

    // Reload current page
    const currentPage = document.querySelector('.page.active');
    if (currentPage && currentPage.id === 'dashboardPage') {
        loadDashboard();
    } else if (currentPage && currentPage.id === 'historyPage') {
        loadHistory();
    }
}

// Retake quiz
function retakeQuiz() {
    if (quizState.currentQuiz) {
        startQuiz(quizState.currentQuiz.id);
    }
}

// ========================================
// DEMO QUIZ
// ========================================

// Show demo quiz
function showDemoQuiz() {
    const demoQuiz = {
        id: 'demo-' + generateId(),
        userId: 'demo',
        examType: 'competitive',
        subject: 'General Knowledge',
        topic: 'Indian History',
        questionType: 'both',
        difficulty: 'medium',
        timeDuration: 5,
        questionCount: 5,
        questions: [
            {
                id: generateId(),
                number: 1,
                type: 'objective',
                question: 'Who was the first Emperor of India?',
                options: ['Ashoka', 'Chandragupta Maurya', 'Akbar', 'Ashoka'],
                correct: 1,
                explanation: 'Chandragupta Maurya was the first emperor of the Mauryan Empire.'
            },
            {
                id: generateId(),
                number: 2,
                type: 'objective',
                question: 'The Quit India Movement was launched in which year?',
                options: ['1940', '1942', '1944', '1946'],
                correct: 1,
                explanation: 'The Quit India Movement was launched on 8 August 1942.'
            },
            {
                id: generateId(),
                number: 3,
                type: 'subjective',
                question: 'Explain the significance of the Swadeshi Movement in Indian Independence.',
                answer: 'The Swadeshi Movement was a significant chapter in India\'s struggle for independence. Launched in 1905, it aimed to promote Indian-made goods and reject British products. The movement played a crucial role in developing national consciousness and self-reliance among Indians.'
            },
            {
                id: generateId(),
                number: 4,
                type: 'objective',
                question: 'Who wrote the book "Discovery of India"?',
                options: ['Mahatma Gandhi', 'Jawaharlal Nehru', 'Rabindranath Tagore', 'Dr. B.R. Ambedkar'],
                correct: 1,
                explanation: 'Jawaharlal Nehru wrote "Discovery of India" during his imprisonment in 1944.'
            },
            {
                id: generateId(),
                number: 5,
                type: 'objective',
                question: 'The Taj Mahal was built by which Mughal Emperor?',
                options: ['Akbar', 'Jahangir', 'Shah Jahan', 'Aurangzeb'],
                correct: 2,
                explanation: 'The Taj Mahal was built by Mughal Emperor Shah Jahan in memory of his wife Mumtaz Mahal.'
            }
        ],
        createdAt: new Date().toISOString(),
        completed: false,
        score: null
    };

    // Initialize quiz state
    quizState = {
        currentQuiz: demoQuiz,
        currentQuestionIndex: 0,
        answers: {},
        markedForReview: [],
        startTime: new Date(),
        timerInterval: null,
        timeRemaining: demoQuiz.timeDuration * 60
    };

    showPage('quiz');

    document.getElementById('quizTitle').textContent = `${demoQuiz.subject} - ${demoQuiz.topic}`;
    document.getElementById('quizExamType').textContent = 'Demo';
    document.getElementById('quizSubject').textContent = demoQuiz.subject;
    document.getElementById('quizDifficulty').textContent = demoQuiz.difficulty;

    startTimer();
    displayQuestion(0);
    generateQuestionDots();
}

// ========================================
// UTILITIES
// ========================================

// Generate unique ID
function generateId() {
    return 'id-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}

// Show toast notification
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');
    const toastIcon = toast.querySelector('.toast-content i');

    toastMessage.textContent = message;

    if (type === 'success') {
        toastIcon.className = 'fas fa-check-circle';
        toastIcon.style.color = '#10B981';
    } else if (type === 'error') {
        toastIcon.className = 'fas fa-exclamation-circle';
        toastIcon.style.color = '#EF4444';
    }

    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// Close toast when clicking
document.getElementById('toast').addEventListener('click', function () {
    this.classList.remove('show');
});

// Close modals when clicking outside
window.addEventListener('click', function (e) {
    if (e.target.classList.contains('modal')) {
        e.target.classList.remove('active');
    }
});

// Close user menu when clicking outside
document.addEventListener('click', function (e) {
    const userDropdown = document.querySelector('.user-dropdown');
    if (userDropdown && !userDropdown.contains(e.target)) {
        document.getElementById('userMenu').classList.remove('show');
    }
});

// Navbar scroll effect
window.addEventListener('scroll', function () {
    const navbar = document.getElementById('navbar');
    if (window.scrollY > 50) {
        navbar.classList.add('scrolled');
    } else {
        navbar.classList.remove('scrolled');
    }
});

// Animate stats on page load
function animateStats() {
    const stats = document.querySelectorAll('.stat-number');

    stats.forEach(stat => {
        const target = parseInt(stat.dataset.count);
        const duration = 2000;
        const step = target / (duration / 16);
        let current = 0;

        const timer = setInterval(() => {
            current += step;
            if (current >= target) {
                current = target;
                clearInterval(timer);
            }
            stat.textContent = Math.floor(current).toLocaleString();
        }, 16);
    });
}

// ========================================
// INITIALIZATION
// ========================================

// Initialize app
document.addEventListener('DOMContentLoaded', function () {
    // Update auth UI
    updateAuthUI();

    // Animate stats if on home page
    if (document.getElementById('homePage').classList.contains('active')) {
        setTimeout(animateStats, 500);
    }

    // Setup filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');

            const filter = this.dataset.filter;
            filterHistory(filter);
        });
    });
});

// Filter history
function filterHistory(filter) {
    if (!AppData.currentUser) return;

    let userQuizzes = AppData.quizzes.filter(q => q.userId === AppData.currentUser.id);

    if (filter === 'completed') {
        userQuizzes = userQuizzes.filter(q => q.completed);
    } else if (filter === 'pending') {
        userQuizzes = userQuizzes.filter(q => !q.completed);
    }

    const container = document.getElementById('historyList');

    if (userQuizzes.length === 0) {
        container.innerHTML = `
            <div class="no-quizzes">
                <i class="fas fa-inbox"></i>
                <p>No ${filter === 'all' ? '' : filter} quizzes found.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = userQuizzes.reverse().map(quiz => createHistoryItem(quiz)).join('');
}