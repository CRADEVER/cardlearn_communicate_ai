# A2 Grammar Error Correction - Training Guide

## Overview

This directory contains optimized training pipeline for A2 (Grammar Error Correction) using state-of-the-art transformer models.

## Files

- **train_a2_gec_optimized.ipynb** - Main training notebook with cross-validation
- **a2_inference.py** - Standalone inference script for production use
- **a2_training_requirements.txt** - Python dependencies

## Quick Start

### 1. Install Dependencies

```bash
pip install -r a2_training_requirements.txt
```

### 2. Prepare Data

Create a CSV file with the following columns:
- `Ungrammatical Statement` - Sentences with grammar errors
- `Standard English` - Corrected versions

Example:
```csv
Ungrammatical Statement,Standard English
they was playing soccer,they were playing soccer
she goes to school,she goes to school
```

### 3. Train Model

Open `train_a2_gec_optimized.ipynb` in Jupyter/Colab and run the cells.

**Configuration options:**
- `MODEL_TYPE`: Choose 'bart' (best), 't5-base' (good), or 't5-small' (fast)
- `DATA_PATH`: Path to your training data
- `NUM_EPOCHS`: Training epochs (default: 4)
- `BATCH_SIZE`: Batch size (default: 8)

### 4. Use Trained Model

#### Using Python Script:

```bash
python a2_inference.py --model ./a2_gec_model_bart --type bart --input "she are running late"
```

#### Using Python API:

```python
from a2_inference import A2GrammarCorrector

corrector = A2GrammarCorrector('./a2_gec_model_bart', model_type='bart')
corrected = corrector.correct("she are running late")
print(corrected)  # Output: she is running late
```

## Model Performance

Based on research from sample datasets:

| Model | BLEU | Exact Match | Training Time |
|-------|------|-------------|---------------|
| BART | ~94% | ~87% | Medium |
| T5-base | ~73% | ~45% | Fast |
| T5-small | ~66% | ~35% | Very Fast |

**Recommendation:** Use **BART** for production quality, **T5-base** for faster training.

## Training Features

- ✅ Automatic GPU detection and optimization
- ✅ 5-fold cross-validation with comprehensive metrics
- ✅ Data preprocessing and cleaning
- ✅ Model checkpointing and resuming
- ✅ BLEU, Accuracy, Precision, Recall, F1 metrics
- ✅ Batch inference support

## Data Format

### Input CSV
```csv
Ungrammatical Statement,Standard English
they was playing soccer last night,they were playing soccer last night
she will goes to the party tonight,she will go to the party tonight
```

### Alternative Column Names
The notebook also accepts:
- `input` / `target`
- `incorrect` / `correct`

## Hardware Requirements

**Minimum:**
- CPU: 4 cores
- RAM: 8GB
- Storage: 5GB

**Recommended:**
- GPU: NVIDIA GPU with 8GB+ VRAM
- RAM: 16GB
- Storage: 10GB

## Troubleshooting

### Out of Memory
- Reduce `BATCH_SIZE` in configuration
- Use `t5-small` instead of `bart`
- Reduce `MAX_LENGTH`

### Slow Training
- Enable GPU if available
- Use `t5-small` for faster iteration
- Reduce `NUM_EPOCHS`

### Poor Results
- Increase training data size
- Train for more epochs
- Try different model type
- Check data quality

## Advanced Usage

### Custom Model Configuration

Edit the configuration in the notebook:

```python
MODEL_CONFIGS = {
    'bart': {
        'name': 'facebook/bart-base',
        'max_length': 128,
        'batch_size': 8,
        'epochs': 4,
        'learning_rate': 3e-5
    },
    # Add custom config here
}
```

### Batch Correction from File

```bash
python a2_inference.py \
  --model ./a2_gec_model_bart \
  --type bart \
  --file input_sentences.txt \
  --output corrected_sentences.txt
```

## Model Output Structure

After training, the model directory contains:
```
a2_gec_model_bart/
├── config.json
├── pytorch_model.bin
├── tokenizer_config.json
├── vocab.json
├── merges.txt
└── special_tokens_map.json
```

## Integration with CradLearn

To integrate with the CradLearn project:

1. Copy the trained model to the project's `models/` directory
2. Use `a2_inference.py` as a module in your application
3. Add API endpoint for grammar correction service

Example integration:
```python
from a2_inference import A2GrammarCorrector

# Initialize once (e.g., in app startup)
corrector = A2GrammarCorrector('./models/a2_gec_model_bart')

# Use in your code
def correct_user_text(text):
    return corrector.correct(text)
```

## References

Based on research from:
- Grammar-Autocorrection-NLP project
- Gramformer library
- T5 and BART transformer architectures

## License

This training pipeline is provided as-is for educational and commercial use.
