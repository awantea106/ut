import sys
import os

# Masuk ke folder root aplikasi
sys.path.insert(0, os.path.dirname(__file__))

# Import variabel 'application' langsung dari file 'app.py'
from app import application