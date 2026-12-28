import gen,numpy as np
from multiprocessing import Pool
if __name__=='__main__':
    with Pool(2) as p: R=p.starmap(gen.batch,[(6000,s) for s in range(100,115)])
    np.concatenate([a for a,_ in R]).tofile('x.bin'); np.concatenate([b for _,b in R]).astype(np.uint8).tofile('y.bin')
