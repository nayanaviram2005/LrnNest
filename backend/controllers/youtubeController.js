const { Innertube } = require('youtubei.js');

// @desc    Get video transcript
// @route   POST /api/youtube/transcript
// @access  Private (Student)
exports.getTranscript = async (req, res) => {
  try {
    const { videoId } = req.body;

    if (!videoId) {
      return res.status(400).json({
        success: false,
        message: 'Video ID is required'
      });
    }

    // Initialize YouTube client
    const youtube = await Innertube.create();
    
    // Get video info
    const info = await youtube.getInfo(videoId);
    
    // Get transcript/captions
    const transcriptData = await info.getTranscript();
    
    if (!transcriptData || !transcriptData.transcript) {
      return res.status(404).json({
        success: false,
        message: 'No transcript available for this video'
      });
    }

    // Extract segments
    const segments = transcriptData.transcript.content.body.initial_segments;
    
    if (!segments || segments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No transcript available for this video'
      });
    }

    // Format transcript: combine all text segments
    const transcriptSegments = segments.map(seg => ({
      text: seg.snippet.runs[0].text,
      start: seg.start_ms / 1000,
      duration: (seg.end_ms - seg.start_ms) / 1000
    }));
    
    const fullTranscript = transcriptSegments
      .map(segment => segment.text)
      .join(' ')
      .replace(/\s+/g, ' ') // Replace multiple spaces with single space
      .trim();

    // Also provide timestamped version for potential future use
    const timestampedTranscript = transcriptSegments;

    res.json({
      success: true,
      videoId,
      transcript: fullTranscript,
      timestamped: timestampedTranscript,
      segmentCount: transcriptData.length
    });

  } catch (error) {
    console.error('Transcript API Error:', error.message);
    
    // Handle specific error cases
    if (error.message.includes('Could not find')) {
      return res.status(404).json({
        success: false,
        message: 'Transcript not available for this video. The video may not have captions.'
      });
    }

    if (error.message.includes('disabled')) {
      return res.status(403).json({
        success: false,
        message: 'Transcripts are disabled for this video'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to fetch transcript',
      error: error.message
    });
  }
};
