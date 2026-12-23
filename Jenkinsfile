pipeline {
    agent any

    tools {
        nodejs 'Node22'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '15'))
        skipDefaultCheckout(true)
    }

    environment {
        SEMGREP = '/home/cfrsi/.local/bin/semgrep'
        GITLEAKS = '/usr/bin/gitleaks'
        TRIVY = '/usr/bin/trivy'
        CI = 'true'
    }

    stages {
        stage('Checkout') {
            steps {
                git branch: 'main',
                    url: 'https://github.com/Molenmist/CFRSI-Learn2.git'
            }
        }

        stage('Verify Tools') {
            steps {
                sh '''
                    set -eu
                    "$SEMGREP" --version
                    "$TRIVY" --version
                    "$GITLEAKS" version
                    node --version
                    npm --version
                '''
            }
        }

        stage('Install Root Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Semgrep SAST') {
            steps {
                sh '''
                    set -eu
                    mkdir -p security-reports
                    chmod 700 security-reports

                    "$SEMGREP" scan \
                      --config p/default \
                      --metrics=off \
                      --exclude node_modules \
                      --exclude .next \
                      --exclude security-reports \
                      --error
                '''
            }
        }

        stage('Gitleaks Secret Scan') {
            steps {
                sh '''
                    set -eu
                    mkdir -p security-reports
                    chmod 700 security-reports

                    "$GITLEAKS" detect \
                      --source . \
                      --baseline-path .gitleaks-baseline.json \
                      --redact \
                      --no-banner \
                      --report-format json \
                      --report-path security-reports/gitleaks.json
                '''
            }
        }

        stage('Trivy Dependency Scan') {
            steps {
                sh '''
                    set -eu
                    "$TRIVY" fs \
                      --scanners vuln \
                      --skip-dirs node_modules \
                      --skip-dirs .next \
                      --severity HIGH,CRITICAL \
                      --exit-code 1 \
                      .
                '''
            }
        }

        stage('Root Typecheck and Tests') {
            steps {
                sh '''
                    set -eu
                    npx prisma generate
                    npm run typecheck
                    npm test
                '''
            }
        }

        stage('Admin Validation') {
            steps {
                dir('CFRSI-Admin') {
                    sh '''
                        set -eu
                        npm ci
                        npx prisma generate
                        npm run typecheck
                        npm test
                    '''
                }
            }
        }

        stage('Production Build Verification') {
            steps {
                sh '''
                    set -eu
                    unset NODE_ENV
                    env NODE_ENV=production npm run build

                    test -f .next/standalone/server.js
                    test -d .next/static

                    echo "Standalone build verified."
                '''
            }
        }
    }

    post {
        success {
            echo 'All DevSecOps validation stages passed.'
        }
        failure {
            echo 'Validation failed. Review the stage logs.'
        }
        always {
            echo 'Security validation finished. No production deployment performed.'
        }
    }
}
