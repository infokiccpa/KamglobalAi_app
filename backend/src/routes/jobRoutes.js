const express = require('express');
const { listPublicJobs, getPublicJob } = require('../controllers/jobController');
const { asyncHandler } = require('../utils/http');
const { publicQuestions } = require('../controllers/recruitController');

const router = express.Router();

router.get('/', asyncHandler(listPublicJobs));
router.get('/:id', asyncHandler(getPublicJob));
router.get('/:id/questions', asyncHandler(publicQuestions));

module.exports = router;
