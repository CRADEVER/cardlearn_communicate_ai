"""
A2 Grammar Error Correction - Inference Script
Use this script to load the trained model and perform grammar correction.
"""

import os
import re
import torch
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM


class A2GrammarCorrector:
    """Grammar error correction model for A2 level."""
    
    def __init__(self, model_path, model_type='bart', device='auto'):
        """
        Initialize the grammar corrector.
        
        Args:
            model_path: Path to the trained model directory
            model_type: Type of model ('bart', 't5-base', 't5-small')
            device: Device to use ('auto', 'cuda', 'cpu')
        """
        self.model_path = model_path
        self.model_type = model_type
        
        # Set device
        if device == 'auto':
            self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        else:
            self.device = device
        
        print(f"Loading model from {model_path}...")
        print(f"Using device: {self.device}")
        
        # Load tokenizer and model
        self.tokenizer = AutoTokenizer.from_pretrained(model_path)
        self.model = AutoModelForSeq2SeqLM.from_pretrained(model_path)
        self.model.to(self.device)
        self.model.eval()
        
        # Set max length based on model type
        self.max_length = 128 if model_type != 't5-small' else 64
        
        print("✓ Model loaded successfully")
    
    @staticmethod
    def clean_text(text):
        """Clean and normalize text."""
        if not isinstance(text, str):
            return text
        text = text.lower()
        text = re.sub(r"^\\.\\s*", "", text)
        text = re.sub(r"[^a-z\\s,?']", "", text)
        text = re.sub(r"\\bwon't\\b", "will not", text)
        text = re.sub(r"\\bcan't\\b", "cannot", text)
        text = re.sub(r"\\bain't\\b", "is not", text)
        text = re.sub(r"n't\\b", " not", text)
        text = " ".join(text.split())
        return text
    
    def correct(self, sentence, max_candidates=1):
        """
        Correct grammar of input sentence.
        
        Args:
            sentence: Input sentence with potential errors
            max_candidates: Number of correction candidates to return
        
        Returns:
            Corrected sentence(s)
        """
        # Clean input
        sentence = self.clean_text(sentence)
        
        # Add prefix for T5 models
        if self.model_type.startswith('t5'):
            input_text = "fix: " + sentence
        else:
            input_text = sentence
        
        # Tokenize
        input_ids = self.tokenizer.encode(
            input_text,
            return_tensors="pt",
            max_length=self.max_length,
            truncation=True
        )
        input_ids = input_ids.to(self.device)
        
        # Generate
        with torch.no_grad():
            outputs = self.model.generate(
                input_ids,
                max_length=self.max_length,
                num_beams=4,
                num_return_sequences=max_candidates,
                early_stopping=True,
                do_sample=False
            )
        
        # Decode
        corrections = []
        for output in outputs:
            corrected = self.tokenizer.decode(output, skip_special_tokens=True).strip()
            corrections.append(corrected)
        
        return corrections[0] if max_candidates == 1 else corrections
    
    def correct_batch(self, sentences):
        """
        Correct grammar for a batch of sentences.
        
        Args:
            sentences: List of input sentences
        
        Returns:
            List of corrected sentences
        """
        return [self.correct(s) for s in sentences]


def main():
    """Example usage."""
    import argparse
    
    parser = argparse.ArgumentParser(description='A2 Grammar Error Correction')
    parser.add_argument('--model', type=str, default='./a2_gec_model_bart',
                        help='Path to trained model')
    parser.add_argument('--type', type=str, default='bart',
                        choices=['bart', 't5-base', 't5-small'],
                        help='Model type')
    parser.add_argument('--input', type=str, help='Input sentence to correct')
    parser.add_argument('--file', type=str, help='Input file with sentences (one per line)')
    parser.add_argument('--output', type=str, help='Output file for corrected sentences')
    
    args = parser.parse_args()
    
    # Initialize corrector
    corrector = A2GrammarCorrector(args.model, args.type)
    
    # Process input
    if args.input:
        # Single sentence
        corrected = corrector.correct(args.input)
        print(f"Input:  {args.input}")
        print(f"Output: {corrected}")
    elif args.file:
        # Batch from file
        with open(args.file, 'r', encoding='utf-8') as f:
            sentences = [line.strip() for line in f if line.strip()]
        
        corrections = corrector.correct_batch(sentences)
        
        if args.output:
            with open(args.output, 'w', encoding='utf-8') as f:
                for orig, corr in zip(sentences, corrections):
                    f.write(f"{orig}\\t{corr}\\n")
            print(f"✓ Corrections saved to {args.output}")
        else:
            for orig, corr in zip(sentences, corrections):
                print(f"{orig} -> {corr}")
    else:
        # Interactive mode
        print("Interactive mode (type 'quit' to exit):")
        while True:
            user_input = input("\\nEnter a sentence: ")
            if user_input.lower() == 'quit':
                break
            if user_input.strip():
                corrected = corrector.correct(user_input)
                print(f"Corrected: {corrected}")


if __name__ == '__main__':
    main()
