#!/bin/bash

# Test script for running seeders
# This script helps validate that all seeders can be executed successfully

echo "=========================================="
echo "Campus Content Co-Creator - Seed Data Test"
echo "=========================================="
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Must be run from services/backend directory"
    exit 1
fi

echo "📋 Checking seeder files..."
SEEDERS=(
    "20240101000001-demo-clubs.js"
    "20240101000002-demo-users.js"
    "20240101000003-demo-brand-kits.js"
    "20240101000004-demo-content-briefs.js"
    "20240101000005-demo-creative-packs.js"
    "20240101000006-demo-assets.js"
    "20240101000007-demo-comments.js"
    "20240101000008-demo-notifications.js"
    "20240101000009-demo-analytics-events.js"
)

MISSING=0
for seeder in "${SEEDERS[@]}"; do
    if [ -f "src/seeders/$seeder" ]; then
        echo "  ✅ $seeder"
    else
        echo "  ❌ $seeder (missing)"
        MISSING=$((MISSING + 1))
    fi
done

if [ $MISSING -gt 0 ]; then
    echo ""
    echo "❌ $MISSING seeder file(s) missing!"
    exit 1
fi

echo ""
echo "✅ All seeder files present!"
echo ""

# Ask user if they want to run the seeders
read -p "Do you want to run the seeders now? (y/n) " -n 1 -r
echo ""

if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo ""
    echo "🔄 Running seeders..."
    echo ""
    
    # Undo existing seeds first
    echo "Clearing existing seed data..."
    npx sequelize-cli db:seed:undo:all
    
    echo ""
    echo "Running new seeds..."
    npx sequelize-cli db:seed:all
    
    if [ $? -eq 0 ]; then
        echo ""
        echo "✅ Seeders completed successfully!"
        echo ""
        echo "📊 Data Summary:"
        echo "  - 6 Clubs"
        echo "  - 12 Users (all roles)"
        echo "  - 6 Brand Kits"
        echo "  - 8 Content Briefs"
        echo "  - 6 Creative Packs"
        echo "  - 21+ Assets"
        echo "  - 7+ Comments"
        echo "  - 10+ Notifications"
        echo "  - 1000+ Analytics Events"
        echo ""
        echo "📖 See SEED_DATA_DOCUMENTATION.md for details"
    else
        echo ""
        echo "❌ Seeder execution failed!"
        exit 1
    fi
else
    echo ""
    echo "ℹ️  Skipped seeder execution"
    echo "   Run manually with: npx sequelize-cli db:seed:all"
fi

echo ""
echo "=========================================="
echo "Done!"
echo "=========================================="
