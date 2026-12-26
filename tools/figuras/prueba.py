import sys, os; sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.abspath(__file__)) + '/../mundo3d']
import cuerpo as C, numpy as np
V, f, g = C.formar([('macrodetails/caucasian-male-old', .6), ('macrodetails/caucasian-male-young', .4), ('macrodetails/universal-male-old-averagemuscle-minweight', .8), ('macrodetails/universal-male-young-averagemuscle-averageweight', .2)])
M = C.mundo(V); print('alto', M[C.grupo('body')][:, 2].max(), {k: v.round(3).tolist() for k, v in C.huesos(M).items()}); W = C.pesos18(M); print(W.sum(1)[:13380].min(), W.shape)
