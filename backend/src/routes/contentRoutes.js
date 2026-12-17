const express = require('express');
const { asyncHandler } = require('../utils/http');
const content = require('../controllers/contentController');
const site = require('../controllers/siteController');

const router = express.Router();

router.get('/posts', asyncHandler(content.listPublicPosts));
router.get('/posts/:slug', asyncHandler(content.getPublicPost));
router.get('/ads', asyncHandler(content.listPublicAds));
router.get('/site', asyncHandler(site.getPublic));

module.exports = router;
